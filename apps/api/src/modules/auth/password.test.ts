import { describe, expect, it } from "vitest";
import { hashPassword, matchesPassword } from "./password.js";

describe("HM-47 password storage", () => {
  it("uses a fresh salt even when two accounts choose the same password", async () => {
    const password = "Mật khẩu 123";
    const first = await hashPassword(password);
    const second = await hashPassword(password);
    expect(first.split("$")[1]).not.toEqual(second.split("$")[1]);
    expect(await matchesPassword(password, first)).toBe(true);
    expect(await matchesPassword(password, second)).toBe(true);
    expect(await matchesPassword(password + " ", second)).toBe(false);
  });

  it("rejects a missing or truncated hash without throwing", async () => {
    expect(await matchesPassword("password1")).toBe(false);
    expect(await matchesPassword("password1", "scrypt-32768-8-3$abcd$00")).toBe(false);
  });
});
