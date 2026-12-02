import '@testing-library/jest-dom/vitest';

// jsdom lacks IntersectionObserver (used by React Bits via motion's useInView).
class IO {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
globalThis.IntersectionObserver ??= IO as unknown as typeof IntersectionObserver;
