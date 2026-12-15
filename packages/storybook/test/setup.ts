// jsdom has no ResizeObserver, which the core controller observes its root with.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  // @ts-expect-error test stub
  globalThis.ResizeObserver = ResizeObserverStub;
}
