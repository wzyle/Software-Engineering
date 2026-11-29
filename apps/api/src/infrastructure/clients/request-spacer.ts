import { ExternalServiceError } from "../../common/http.js";

/**
 * Starts requests at least `minIntervalMs` apart (public routing services allow about one per
 * second). A request that would have to wait longer than `maxWaitMs` is refused at once, so a busy
 * moment gives estimates instead of a request that hangs.
 */
export class RequestSpacer {
  private nextSlot = 0;

  constructor(
    private readonly minIntervalMs: number,
    private readonly maxWaitMs: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => setTimeout(resolve, ms)),
  ) {}

  async wait(): Promise<void> {
    const now = this.now();
    const slot = Math.max(now, this.nextSlot);
    if (slot - now > this.maxWaitMs) {
      throw new ExternalServiceError("routing", "too many requests waiting");
    }
    this.nextSlot = slot + this.minIntervalMs;
    if (slot > now) await this.sleep(slot - now);
  }
}
