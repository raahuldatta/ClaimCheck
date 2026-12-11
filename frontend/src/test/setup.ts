import '@testing-library/jest-dom/vitest';

// jsdom doesn't implement matchMedia; gsap.matchMedia() (used for
// prefers-reduced-motion checks) needs it to exist on window.
if (!window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}
