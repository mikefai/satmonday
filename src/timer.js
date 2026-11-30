// Deadline-based countdown. Deriving remaining time from a wall-clock deadline
// rather than decrementing a counter means a backgrounded tab, a suspended
// laptop, or a paused interval cannot grant extra testing time.
export const WARN_THRESHOLDS = Object.freeze([300, 60]);

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (value) => String(value).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

export class Timer {
  #durationSeconds;
  #onTick;
  #onExpire;
  #onWarn;
  #now;
  #intervalMs;
  #deadline = null;
  #frozenRemaining = null;
  #handle = null;
  #expired = false;
  #warned = new Set();

  constructor({ durationSeconds, onTick, onExpire, onWarn, now = Date.now, intervalMs = 1000 }) {
    this.#durationSeconds = durationSeconds;
    this.#onTick = onTick || (() => {});
    this.#onExpire = onExpire || (() => {});
    this.#onWarn = onWarn || (() => {});
    this.#now = now;
    this.#intervalMs = intervalMs;
  }

  get remaining() {
    if (this.#deadline === null) {
      return this.#frozenRemaining === null ? this.#durationSeconds : this.#frozenRemaining;
    }
    return Math.max(0, Math.min(this.#durationSeconds, (this.#deadline - this.#now()) / 1000));
  }

  get deadline() {
    return this.#deadline;
  }

  get running() {
    return this.#handle !== null;
  }

  #clearInterval() {
    if (this.#handle !== null) {
      clearInterval(this.#handle);
      this.#handle = null;
    }
  }

  #arm() {
    this.#clearInterval();
    this.#handle = setInterval(() => this._tickForTest(), this.#intervalMs);
    if (this.#handle && typeof this.#handle.unref === "function") this.#handle.unref();
  }

  start(remainingSeconds) {
    const seconds = Number.isFinite(remainingSeconds)
      ? Math.max(0, Math.min(this.#durationSeconds, remainingSeconds))
      : this.#durationSeconds;
    this.#frozenRemaining = null;
    this.#expired = false;
    this.#warned = new Set();
    this.#deadline = this.#now() + seconds * 1000;
    this.#arm();
  }

  resume({ remaining, deadline }) {
    const maxMs = this.#durationSeconds * 1000;
    const now = this.#now();
    if (Number.isFinite(deadline) && deadline > now && deadline - now <= maxMs) {
      this.#frozenRemaining = null;
      this.#deadline = deadline;
    } else if (Number.isFinite(remaining)) {
      this.#frozenRemaining = Math.max(0, Math.min(this.#durationSeconds, remaining));
      this.#deadline = now + this.#frozenRemaining * 1000;
    } else {
      this.#frozenRemaining = this.#durationSeconds;
      this.#deadline = now + maxMs;
    }
    this.#expired = false;
    this.#warned = new Set();
    this.#arm();
  }

  pause() {
    const value = this.remaining;
    this.#clearInterval();
    this.#deadline = null;
    this.#frozenRemaining = value;
    return value;
  }

  stop() {
    this.#clearInterval();
    this.#deadline = null;
  }

  // Named for the test hook; the interval calls this same method.
  _tickForTest() {
    const remaining = this.remaining;
    this.#onTick({ remaining, text: formatClock(remaining) });

    for (const threshold of WARN_THRESHOLDS) {
      if (remaining <= threshold && !this.#warned.has(threshold)) {
        this.#warned.add(threshold);
        this.#onWarn(threshold);
      }
    }

    if (remaining <= 0 && !this.#expired) {
      this.#expired = true;
      this.#clearInterval();
      this.#onExpire();
    }
  }
}
