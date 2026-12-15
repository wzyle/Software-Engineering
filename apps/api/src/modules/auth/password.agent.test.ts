import type * as nodeCrypto from "node:crypto";
import { scrypt } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, matchesPassword } from "./password.js";

const randomBytes = vi.hoisted(() => vi.fn<(size: number) => Buffer>());

vi.mock("node:crypto", async () => {
  const crypto = await vi.importActual<typeof nodeCrypto>("node:crypto");
  return { ...crypto, randomBytes, scrypt: vi.fn(crypto.scrypt) };
});

const salt = "ab".repeat(16);
const prefix = `scrypt-32768-8-3$${salt}$`;
// Python hashlib.scrypt with password1, the ASCII salt above, N=32768, r=8, p=3.
const key =
  "290777cc8d52ec5a9349072a4b7c2dedb9531bc4d78dedbc8fc47aac4614595f" +
  "15a6b9090b45d9abb8254c1c54c46a666813cebbe9771852aa711cfce3b1eb1a";
const hash = prefix + key;

beforeEach(() => {
  randomBytes.mockReset().mockImplementation((size: number) => Buffer.alloc(size, 0xab));
  vi.mocked(scrypt).mockReset();
});

describe("Normal", () => {
  it("stores the expected scrypt key and requests a fresh salt for each account", async () => {
    await expect(hashPassword("password1")).resolves.toBe(hash);
    randomBytes.mockReturnValueOnce(Buffer.alloc(16, 0xcd));
    const second = await hashPassword("password1");
    expect(second.split("$")[1]).toBe("cd".repeat(16));
    expect(second.split("$")[2]).not.toBe(key);
    await expect(matchesPassword("password1", second)).resolves.toBe(true);
  });

  it("preserves accents and spaces in a password", async () => {
    const password = " Mật khẩu 123 ";
    const stored = await hashPassword(password);
    await expect(matchesPassword(password, stored)).resolves.toBe(true);
    await expect(matchesPassword(password.trim(), stored)).resolves.toBe(false);
  });

  it("rejects a password that differs by one character", async () => {
    await expect(matchesPassword("password2", hash)).resolves.toBe(false);
  });
});

describe("Boundary (BVA)", () => {
  // Routes enforce the login and registration minima. Storage accepts strings of any length.
  it.each([0, 1, 2, 7, 8, 9])("preserves a password of length %i", async (length: number) => {
    const password = "a".repeat(length);
    const stored = await hashPassword(password);
    await expect(matchesPassword(password, stored)).resolves.toBe(true);
    await expect(matchesPassword(password + "a", stored)).resolves.toBe(false);
  });

  it.each([0, 63, 64, 65])("checks a stored key of %i bytes", async (bytes: number) => {
    const stored = prefix + (key + "00").slice(0, bytes * 2);
    await expect(matchesPassword("password1", stored)).resolves.toBe(bytes === 64);
  });
});

describe("Errors", () => {
  it("still derives a key for an unknown account and denies the login", async () => {
    await expect(matchesPassword("password1")).resolves.toBe(false);
    expect(scrypt).toHaveBeenCalledExactlyOnceWith(
      "password1",
      expect.any(String),
      64,
      expect.objectContaining({ N: 32768, r: 8, p: 3 }),
      expect.any(Function),
    );
  });

  it.each([
    ["empty", ""],
    ["unsupported", `unknown$${salt}$${key}`],
    ["truncated", prefix.slice(0, -1)],
    ["non-hexadecimal", prefix + "zz".repeat(64)],
  ])("rejects a %s hash", async (_kind: string, stored: string) => {
    await expect(matchesPassword("password1", stored)).resolves.toBe(false);
  });

  it("propagates a failure to generate a salt", async () => {
    const error = new Error("Random bytes unavailable");
    randomBytes.mockImplementationOnce(() => {
      throw error;
    });
    await expect(hashPassword("password1")).rejects.toBe(error);
    expect(scrypt).not.toHaveBeenCalled();
  });

  it.each(["hashing", "verification"])(
    "propagates a scrypt failure during %s",
    async (operation: string) => {
      const error = new Error("Key derivation failed");
      vi.mocked(scrypt).mockImplementationOnce((...args: Parameters<typeof scrypt>) => {
        args[4](error, Buffer.alloc(0));
      });
      const result =
        operation === "hashing" ? hashPassword("password1") : matchesPassword("password1", hash);
      await expect(result).rejects.toBe(error);
    },
  );
});
