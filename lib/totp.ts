import { createHmac, timingSafeEqual } from "node:crypto";

export function normalizeTotpSecret(secret: string) {
  const value = secret.toUpperCase().replace(/=+$/, "");
  return /^[A-Z2-7]{32,128}$/.test(value) ? value : undefined;
}

export function totpTick(secret: string, code: unknown, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return;
  const base32 = normalizeTotpSecret(secret);
  if (!base32) return;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of base32) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >> bits) & 255); }
  }
  const current = Math.floor(now / 30_000);
  for (const tick of [current, current - 1]) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(tick));
    const digest = createHmac("sha1", Buffer.from(bytes)).update(counter).digest();
    const offset = digest.at(-1)! & 15;
    const pin = String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
    if (timingSafeEqual(Buffer.from(code), Buffer.from(pin))) return tick;
  }
}
