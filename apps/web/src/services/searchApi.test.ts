import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, REQUEST_TIMEOUT_MS } from "./searchApi";

/** A server that accepts the request and never replies: the promise ends only on abort. */
const neverAnswers = (_url: string, init: RequestInit) =>
  new Promise((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });

afterEach(() => vi.restoreAllMocks());

describe("apiRequest timeout (D01)", () => {
  it("fails with a TimeoutError when the server never answers", async () => {
    vi.stubGlobal("fetch", neverAnswers);
    const real = AbortSignal.timeout.bind(AbortSignal);
    // Same behaviour, but a 20 ms wait instead of 15 s.
    const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => real(20));

    await expect(apiRequest("/searches")).rejects.toMatchObject({ name: "TimeoutError" });
    expect(timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
    vi.unstubAllGlobals();
  });

  it("still stops at once when the caller aborts", async () => {
    vi.stubGlobal("fetch", neverAnswers);
    const controller = new AbortController();
    const pending = apiRequest("/searches", "GET", undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    vi.unstubAllGlobals();
  });
});
