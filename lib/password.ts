import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const staffPasswordMin = 5;
export const staffPasswordMax = 128;

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const emptySalt = Buffer.alloc(16);
const emptyKey = Buffer.alloc(32);

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, options, (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt-v1:${salt.toString("hex")}:${key.toString("hex")}`;
}

const passwordEncoding = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{64})$/;
export function hasPasswordHash(value?:string) {
  return passwordEncoding.test(value ?? "");
}

export async function verifyPassword(password: string, stored?: string) {
  const encoded = stored?.match(passwordEncoding);
  const salt = encoded ? Buffer.from(encoded[1], "hex") : emptySalt;
  const expected = encoded ? Buffer.from(encoded[2], "hex") : emptyKey;
  return timingSafeEqual(await derive(password, salt), expected) && Boolean(encoded);
}
