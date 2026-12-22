import "@testing-library/jest-dom/vitest";

// The jsdom version in this project lacks the timeout used by the storefront proxy.
if (!AbortSignal.timeout) {
  AbortSignal.timeout = (ms) => {
    const controller = new AbortController();
    const timer: unknown = setTimeout(() => controller.abort(new DOMException("Timed out", "TimeoutError")), ms);
    if (timer && typeof timer === "object" && "unref" in timer && typeof timer.unref === "function") timer.unref();
    return controller.signal;
  };
}

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
