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

if (!window.ResizeObserver) {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

if (!Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    toJSON: () => {},
  });
}

if (!HTMLElement.prototype.animate) {
  HTMLElement.prototype.animate = () =>
    ({
      cancel: () => {},
      finish: () => {},
      pause: () => {},
      play: () => {},
      reverse: () => {},
      updatePlaybackRate: () => {},
      onfinish: null,
      oncancel: null,
      currentTime: 0,
      playbackRate: 1,
      playState: 'finished',
      replaceState: 'active',
      pending: false,
      ready: Promise.resolve({} as Animation),
      finished: Promise.resolve({} as Animation),
    }) as unknown as Animation;
}
