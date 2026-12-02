import { join } from "node:path";
import type { SQLInputValue, SQLOutputValue } from "node:sqlite";
import { MessageChannel, receiveMessageOnPort, Worker } from "node:worker_threads";

type Row = Record<string, SQLOutputValue>;
type Statement = {
  all(...parameters: SQLInputValue[]): Row[];
  get(...parameters: SQLInputValue[]): Row | undefined;
  run(...parameters: SQLInputValue[]): { changes: number | bigint };
};

export type TechFestDatabase = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
  readonly isTransaction: boolean;
};

type QueryResponse = {
  result?: { rows: Row[]; changes: number };
  failure?: string | true;
  inTransaction: boolean;
};

// The existing data layer makes synchronous calls and groups writes into short
// transactions. Keep the network connection and PostgreSQL client on a worker.
export class PostgresDatabase implements TechFestDatabase {
  private worker?: Worker;
  private ready = false;
  isTransaction = false;

  constructor(private readonly url: string, private readonly sqlitePath: string) {}

  private getWorker() {
    if (this.worker) return this.worker;
    const worker = new Worker(join(/* turbopackIgnore: true */ process.cwd(), "lib/postgres-worker.cjs"), {
      workerData: { url: this.url, sqlitePath: this.sqlitePath },
    });
    const disconnected = () => {
      if (this.worker !== worker) return;
      this.worker = undefined;
      this.ready = false;
      this.isTransaction = false;
    };
    worker.once("error", disconnected);
    worker.once("exit", disconnected);
    worker.unref();
    return this.worker = worker;
  }

  private query(sql: string, parameters: SQLInputValue[] = []) {
    if (sql === "ROLLBACK" && !this.isTransaction) return;
    const { port1, port2 } = new MessageChannel();
    const signal = new Int32Array(new SharedArrayBuffer(4));
    const worker = this.getWorker();
    let response: QueryResponse | undefined;
    try {
      worker.postMessage({ sql, parameters, signal, port: port2 }, [port2]);
      if (Atomics.wait(signal, 0, 0, this.ready ? 12_000 : 55_000) !== "timed-out") {
        response = receiveMessageOnPort(port1)?.message as QueryResponse | undefined;
      }
    } finally {
      port1.close();
    }
    if (!response) {
      this.worker = undefined;
      this.ready = false;
      this.isTransaction = false;
      void worker.terminate();
      throw new Error("TechFest PostgreSQL request timed out");
    }
    this.isTransaction = response.inTransaction;
    if (response.failure) {
      const error = new Error(response.failure === "23505" ? "UNIQUE constraint failed" : "TechFest PostgreSQL query failed");
      if (typeof response.failure === "string") Object.assign(error, { code: response.failure });
      throw error;
    }
    this.ready = true;
    return response.result;
  }

  exec(sql: string) {
    this.query(sql);
  }

  prepare(sql: string): Statement {
    return {
      all: (...parameters) => this.query(sql, parameters)!.rows,
      get: (...parameters) => this.query(sql, parameters)!.rows[0],
      run: (...parameters) => ({ changes: this.query(sql, parameters)!.changes }),
    };
  }
}
