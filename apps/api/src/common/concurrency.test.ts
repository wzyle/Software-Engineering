import { describe, expect, it, vi } from "vitest";
import { mapWithConcurrency } from "./concurrency.js";

describe("mapWithConcurrency", () => {
  it.each([0, -1, Number.NaN])("rejects a limit of %s without doing the work", async (limit) => {
    const worker = vi.fn(async (n: number) => n);
    await expect(mapWithConcurrency([1, 2], limit, worker)).rejects.toThrow(RangeError);
    expect(worker).not.toHaveBeenCalled();
  });
});
