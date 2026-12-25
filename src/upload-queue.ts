type Report = {
  failed: (message: string) => void;
  recovered: () => void;
};

const MAX_WAIT = 30_000;

/**
 * Runs one round's uploads: never two at once, and again after a failure until it works. A change
 * reported while an upload is running leads to another upload, so it can't get lost.
 */
export class UploadQueue {
  private pending = false;
  private resetFirst = false;
  private running = false;
  private stopped = false;
  private failures = 0;
  private retryAt = 0;
  private lastError = '';

  constructor(
    private readonly upload: () => Promise<void>,
    private readonly reset: () => Promise<void>,
    private readonly report: Report,
  ) {}

  /** Something changed: upload at the next tick. */
  request() {
    this.pending = true;
  }

  /** Empty the round on the site, then upload everything again. */
  requestReset() {
    this.resetFirst = true;
    this.pending = true;
    this.retryAt = 0;
  }

  stop() {
    this.stopped = true;
  }

  /** Called every second. */
  async tick(): Promise<void> {
    if (this.stopped || this.running || !this.pending || Date.now() < this.retryAt) return;

    this.running = true;
    this.pending = false; // from here on, a new change counts for the next upload
    try {
      if (this.resetFirst) {
        await this.reset();
        this.resetFirst = false;
      }
      if (this.stopped) return;
      await this.upload();
      if (this.failures > 0) this.report.recovered();
      this.failures = 0;
      this.lastError = '';
    } catch (error) {
      this.pending = true;
      this.failures += 1;
      this.retryAt = Date.now() + Math.min(MAX_WAIT, 1000 * 2 ** this.failures);
      const message = error instanceof Error ? error.message : String(error);
      if (message !== this.lastError && !this.stopped) this.report.failed(message); // not again for every retry
      this.lastError = message;
    } finally {
      this.running = false;
    }
  }
}
