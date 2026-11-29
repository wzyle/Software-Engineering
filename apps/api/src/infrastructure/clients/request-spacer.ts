import { ExternalServiceError } from "../../common/http.js";

/**
 * Sends requests one at a time, each at least `minIntervalMs` after the previous one has ended:
 * public routing services allow about one per second and refuse overlapping requests. A request
 * that cannot start within `maxWaitMs` is refused, so a busy moment gives estimates instead of a
 * request that hangs. An interval of 0 (an own server) sends everything at once.
 */
export class RequestSpacer {
  private queue: Promise<unknown> = Promise.resolve();
  private pending = 0;
  private freeAt = 0;

  constructor(
    private readonly minIntervalMs: number,
    private readonly maxWaitMs: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  /** `maxWaitMs` replaces the usual limit for this request. */
  async run<T>(request: () => Promise<T>, maxWaitMs: number = this.maxWaitMs): Promise<T> {
    if (this.minIntervalMs === 0) return request();
    const busy = () => new ExternalServiceError("routing", "too many requests waiting");
    if (this.pending * this.minIntervalMs > maxWaitMs) throw busy();

    const queuedAt = this.now();
    this.pending++;
    const turn = this.queue.then(async () => {
      if (this.now() - queuedAt > maxWaitMs) throw busy();
      const gap = this.freeAt - this.now();
      if (gap > 0) await this.sleep(gap);
      try {
        return await request();
      } finally {
        this.freeAt = this.now() + this.minIntervalMs;
      }
    });
    this.queue = turn.catch(() => undefined);
    try {
      return await turn;
    } finally {
      this.pending--;
    }
  }
}
