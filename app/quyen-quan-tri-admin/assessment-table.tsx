import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { PaginatedTable } from "./paginated-list";

export default function AssessmentTable({ label, columns, empty, className, children }: {
  label: string; columns: string[]; empty: string; className: string; children: ReactNode[];
}) {
  return <PaginatedTable label={label} tableLabel={label} tableRole="table"
    tableClassName={`assessment-table ${className}`}
    headers={<tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr>}>
    {children.length ? children : <tr><td colSpan={columns.length}>
      <div className="assessment-table-empty" role="status"><Inbox size={20} aria-hidden />{empty}</div>
    </td></tr>}
  </PaginatedTable>;
}
