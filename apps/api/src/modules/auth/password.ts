import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const scheme = "scrypt-32768-8-3";
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return [scheme, salt, (await derive(password, salt)).toString("hex")].join("$");
}

export async function matchesPassword(password: string, hash?: string) {
  const [format, salt, stored] = hash?.split("$") ?? [];
  // Do the same expensive work for an unknown email.
  const key = await derive(password, salt || "0".repeat(32));
  const expected = Buffer.from(stored ?? "", "hex");
  return format === scheme && expected.length === key.length && timingSafeEqual(expected, key);
}
