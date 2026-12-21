import '@testing-library/jest-dom/vitest'

// jsdom lacks these browser APIs; cmdk needs them. (Server tests run in the node environment: skip there.)
if (typeof window !== 'undefined') {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
  Element.prototype.scrollIntoView ??= () => {}
}
