// Canvas scratchpad with normalized stroke persistence. Points are stored as
// [x, y] pairs in the 0–1 canvas-relative space, so a resize never smears a
// stroke the way the original SAT SUNDAY device-pixel storage did.
const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));

export class Scratchpad {
  #canvas;
  #drawer;
  #toggle;
  #ctx;
  #onChange;
  #strokeLimit;
  #pointLimit;
  #inkColor;
  #strokes = [];
  #activeStroke = null;
  #pointerId = null;
  #observer = null;

  constructor(canvas, { onChange, strokeLimit = 200, pointLimit = 2000, inkColor = "#14213D" } = {}) {
    if (!canvas || typeof canvas.getContext !== "function") {
      throw new TypeError("Scratchpad requires a canvas element");
    }
    this.#canvas = canvas;
    this.#drawer = canvas.closest("#scratchpad-drawer") || document.getElementById("scratchpad-drawer");
    this.#toggle = document.getElementById("scratchpad-toggle");
    this.#ctx = canvas.getContext("2d");
    this.#onChange = typeof onChange === "function" ? onChange : () => {};
    this.#strokeLimit = strokeLimit;
    this.#pointLimit = pointLimit;
    this.#inkColor = inkColor;

    canvas.style.touchAction = "none";
    this.#bindPointer();

    if (typeof ResizeObserver === "function") {
      this.#observer = new ResizeObserver(() => this.redraw());
      this.#observer.observe(canvas.parentElement || canvas);
    }
    this.redraw();
  }

  get isOpen() {
    return Boolean(this.#drawer) && !this.#drawer.hidden;
  }

  open() {
    if (!this.#drawer) return;
    this.#drawer.hidden = false;
    this.#toggle?.setAttribute("aria-expanded", "true");
    this.#toggle?.setAttribute("aria-pressed", "true");
    this.#toggle?.setAttribute("aria-label", "Close the scratchpad");
    requestAnimationFrame(() => {
      this.redraw();
      this.#canvas.focus?.({ preventScroll: true });
    });
  }

  close() {
    if (!this.#drawer || this.#drawer.hidden) return;
    this.#finishPointer();
    this.#drawer.hidden = true;
    this.#toggle?.setAttribute("aria-expanded", "false");
    this.#toggle?.setAttribute("aria-pressed", "false");
    this.#toggle?.setAttribute("aria-label", "Open the scratchpad");
    this.#toggle?.focus();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  loadStrokes(strokes) {
    this.#strokes = Array.isArray(strokes)
      ? strokes.slice(0, this.#strokeLimit).map((stroke) =>
          (Array.isArray(stroke) ? stroke : []).slice(0, this.#pointLimit).map((point) =>
            Array.isArray(point) ? [clamp01(point[0]), clamp01(point[1])] : [0, 0],
          ),
        )
      : [];
    this.#activeStroke = null;
    this.#pointerId = null;
    this.redraw();
  }

  serialize() {
    return this.#strokes.map((stroke) => stroke.map(([x, y]) => [x, y]));
  }

  undo() {
    if (this.#strokes.length === 0) return;
    this.#strokes.pop();
    this.redraw();
    this.#onChange(this.serialize(), { notice: "Last scratchpad stroke removed." });
  }

  clear() {
    if (this.#strokes.length === 0) return;
    this.#strokes = [];
    this.#activeStroke = null;
    this.redraw();
    this.#onChange(this.serialize(), { notice: "Scratchpad cleared." });
  }

  redraw() {
    const canvas = this.#canvas;
    const ctx = this.#ctx;
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = globalThis.devicePixelRatio || 1;
    const width = Math.max(1, Math.round((rect.width || canvas.clientWidth || 1200) * dpr));
    const height = Math.max(1, Math.round((rect.height || canvas.clientHeight || 720) * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = this.#inkColor;
    ctx.lineWidth = Math.max(2, Math.round(width / 420));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of this.#strokes) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      const [x0, y0] = stroke[0];
      ctx.moveTo(x0 * width, y0 * height);
      if (stroke.length === 1) ctx.lineTo(x0 * width + 0.01, y0 * height + 0.01);
      else for (let i = 1; i < stroke.length; i += 1) ctx.lineTo(stroke[i][0] * width, stroke[i][1] * height);
      ctx.stroke();
    }
  }

  #pointFromEvent(event) {
    const rect = this.#canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return [clamp01((event.clientX - rect.left) / rect.width), clamp01((event.clientY - rect.top) / rect.height)];
  }

  #drawSegment(from, to) {
    const ctx = this.#ctx;
    if (!ctx) return;
    ctx.strokeStyle = this.#inkColor;
    ctx.lineWidth = Math.max(2, Math.round(this.#canvas.width / 420));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from[0] * this.#canvas.width, from[1] * this.#canvas.height);
    ctx.lineTo(to[0] * this.#canvas.width, to[1] * this.#canvas.height);
    ctx.stroke();
  }

  #finishPointer() {
    if (!this.#activeStroke) return;
    this.#activeStroke = null;
    this.#pointerId = null;
    this.#onChange(this.serialize(), { committed: true });
  }

  #bindPointer() {
    const canvas = this.#canvas;
    canvas.addEventListener("pointerdown", (event) => {
      if (this.#activeStroke) return;
      if (this.#strokes.length >= this.#strokeLimit) {
        this.#onChange(this.serialize(), { truncated: true, notice: "Scratchpad stroke limit reached." });
        event.preventDefault();
        return;
      }
      const point = this.#pointFromEvent(event);
      if (!point) return;
      this.#activeStroke = [point];
      this.#strokes.push(this.#activeStroke);
      this.#pointerId = event.pointerId ?? null;
      try { canvas.setPointerCapture(event.pointerId); } catch { /* capture is advisory */ }
      this.redraw();
      event.preventDefault();
    });

    canvas.addEventListener("pointermove", (event) => {
      if (!this.#activeStroke) return;
      if (this.#pointerId !== null && event.pointerId !== this.#pointerId) return;
      if (this.#activeStroke.length >= this.#pointLimit) return;
      const point = this.#pointFromEvent(event);
      if (!point) return;
      const previous = this.#activeStroke[this.#activeStroke.length - 1];
      this.#activeStroke.push(point);
      this.#drawSegment(previous, point);
      event.preventDefault();
    });

    for (const name of ["pointerup", "pointercancel", "pointerleave"]) {
      canvas.addEventListener(name, (event) => {
        if (this.#pointerId !== null && event.pointerId !== this.#pointerId) return;
        try { canvas.releasePointerCapture(event.pointerId); } catch { /* already released */ }
        this.#finishPointer();
      });
    }
  }

  destroy() {
    this.#observer?.disconnect();
  }
}
