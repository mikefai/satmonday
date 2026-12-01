// Full-height, resizable Desmos drawer for Math modules only.
const DESMOS_SRC =
  "https://www.desmos.com/api/v1.8/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6";
const LOAD_TIMEOUT_MS = 12000;

export class DesmosLoader {
  #container;
  #statusEl;
  #drawer;
  #toggle;
  #widthStorageKey;
  #script = null;
  #loading = null;
  #calculator = null;
  #expressions = [];
  #resizeAbort = null;
  #observer = null;

  constructor({ container, statusEl, widthStorageKey = "satMonday.desmosWidth.v1" } = {}) {
    if (!container || typeof container.replaceChildren !== "function") {
      throw new TypeError("DesmosLoader requires a container element");
    }
    this.#container = container;
    this.#statusEl = statusEl || null;
    this.#drawer = container.closest("#desmos-drawer") || document.getElementById("desmos-drawer");
    this.#toggle = document.getElementById("desmos-toggle");
    this.#widthStorageKey = widthStorageKey;
    this.#restoreWidth();
    this.startResize(document.getElementById("desmos-resize"));
    if (typeof ResizeObserver === "function") {
      this.#observer = new ResizeObserver(() => this.#resize());
      this.#observer.observe(container);
    }
  }

  get isOpen() {
    return Boolean(this.#drawer) && !this.#drawer.hidden;
  }

  #setStatus(message, tone = "info") {
    if (!this.#statusEl) return;
    this.#statusEl.textContent = message;
    this.#statusEl.dataset.tone = tone;
  }

  ensureLoaded() {
    if (globalThis.Desmos?.GraphingCalculator) return Promise.resolve();
    if (this.#loading) return this.#loading;

    this.#loading = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Desmos did not load within 12 seconds. Check your connection and retry."));
      }, LOAD_TIMEOUT_MS);
      const finish = (error) => {
        clearTimeout(timer);
        this.#loading = null;
        if (error) reject(error);
        else resolve();
      };
      if (!this.#script) {
        const script = document.createElement("script");
        script.src = DESMOS_SRC;
        script.async = true;
        script.addEventListener("load", () => {
          if (globalThis.Desmos?.GraphingCalculator) finish(null);
          else {
            this.#script = null;
            script.remove();
            finish(new Error("Desmos loaded but its graphing API was unavailable."));
          }
        });
        script.addEventListener("error", () => {
          this.#script = null;
          script.remove();
          finish(new Error("Desmos could not be downloaded from the network."));
        });
        this.#script = script;
        document.head.appendChild(script);
      } else {
        this.#script.addEventListener("load", () => finish(null), { once: true });
        this.#script.addEventListener("error", () =>
          finish(new Error("Desmos could not be downloaded from the network.")), { once: true });
      }
    });
    return this.#loading;
  }

  async open() {
    if (!this.#drawer) return;
    this.#drawer.hidden = false;
    this.#toggle?.setAttribute("aria-expanded", "true");
    this.#toggle?.setAttribute("aria-pressed", "true");
    this.#toggle?.setAttribute("aria-label", "Close the graphing calculator");
    this.#setStatus("Loading the Desmos graphing calculator…", "info");

    try {
      await this.ensureLoaded();
      if (!this.#calculator) {
        this.#container.replaceChildren();
        this.#container.classList.add("is-live");
        this.#calculator = globalThis.Desmos.GraphingCalculator(this.#container, {
          calculatorSsoInfo: null,
        });
      }
      this.#setStatus("Desmos graphing calculator is ready.", "ready");
      this.#applyExpressions();
      this.#resize();
      this.#drawer.querySelector("#desmos-close")?.focus();
    } catch (error) {
      this.#setStatus(error instanceof Error ? error.message : String(error), "error");
    }
  }

  close() {
    if (!this.#drawer || this.#drawer.hidden) return;
    this.#drawer.hidden = true;
    this.#toggle?.setAttribute("aria-expanded", "false");
    this.#toggle?.setAttribute("aria-pressed", "false");
    this.#toggle?.setAttribute("aria-label", "Open the graphing calculator");
    this.#toggle?.focus();
  }

  toggle() {
    if (this.isOpen) this.close();
    else return this.open();
    return Promise.resolve();
  }

  setExpressions(expressions) {
    this.#expressions = Array.isArray(expressions) ? expressions.filter((item) => typeof item === "string") : [];
    if (this.#calculator) this.#applyExpressions();
  }

  #applyExpressions() {
    if (!this.#calculator) return;
    this.#calculator.setBlank();
    const rejected = [];
    for (const expression of this.#expressions) {
      try {
        this.#calculator.setExpression({ content: expression });
      } catch {
        rejected.push(expression);
      }
    }
    if (rejected.length > 0) {
      this.#setStatus(`Skipped ${rejected.length} expression${rejected.length === 1 ? "" : "s"} Desmos could not graph: ${rejected.join("; ")}`, "error");
    } else if (this.#expressions.length > 0) {
      this.#setStatus("Desmos graphing calculator is ready.", "ready");
    }
  }

  #resize() {
    if (!this.#calculator) return;
    try { this.#calculator.resize(); } catch { /* advisory */ }
  }

  #clampWidth(width) {
    const max = Math.max(320, Math.min(globalThis.innerWidth - 64, 960));
    return Math.round(Math.max(320, Math.min(width, max)));
  }

  #applyWidth(width) {
    this.#drawer?.style.setProperty("--desmos-width", `${this.#clampWidth(width)}px`);
    this.#resize();
  }

  #restoreWidth() {
    try {
      const value = Number.parseInt(globalThis.localStorage?.getItem(this.#widthStorageKey) ?? "", 10);
      if (Number.isFinite(value)) this.#applyWidth(value);
    } catch { /* storage unavailable: use the stylesheet default */ }
  }

  #saveWidth() {
    try {
      const value = this.#drawer?.style.getPropertyValue("--desmos-width");
      if (value) globalThis.localStorage?.setItem(this.#widthStorageKey, value);
      else globalThis.localStorage?.removeItem(this.#widthStorageKey);
    } catch { /* width stays session-only */ }
  }

  startResize(handle) {
    if (!handle || !this.#drawer) return;
    this.#resizeAbort?.abort();
    const abort = new AbortController();
    this.#resizeAbort = abort;
    const { signal } = abort;

    handle.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      handle.setPointerCapture?.(event.pointerId);
      handle.classList.add("dragging");
      const move = (moveEvent) => this.#applyWidth(globalThis.innerWidth - moveEvent.clientX);
      const stop = (upEvent) => {
        if (handle.hasPointerCapture?.(upEvent.pointerId)) handle.releasePointerCapture(upEvent.pointerId);
        handle.classList.remove("dragging");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", stop);
        handle.removeEventListener("pointercancel", stop);
        this.#saveWidth();
      };
      handle.addEventListener("pointermove", move, { signal });
      handle.addEventListener("pointerup", stop, { signal });
      handle.addEventListener("pointercancel", stop, { signal });
    }, { signal });

    handle.addEventListener("dblclick", () => {
      this.#drawer.style.removeProperty("--desmos-width");
      this.#saveWidth();
      this.#resize();
    }, { signal });

    handle.addEventListener("keydown", (event) => {
      const step = event.shiftKey ? 48 : 16;
      let delta = 0;
      if (event.code === "ArrowLeft") delta = step;
      else if (event.code === "ArrowRight") delta = -step;
      else return;
      event.preventDefault();
      this.#applyWidth(this.#drawer.getBoundingClientRect().width + delta);
      this.#saveWidth();
    }, { signal });
  }

  destroy() {
    this.#resizeAbort?.abort();
    this.#observer?.disconnect();
    this.#calculator?.destroy?.();
    this.#calculator = null;
  }
}
