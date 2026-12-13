export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'theme';

/** Mirrors the inline script in index.html, which reads this same key
    before first paint to avoid a flash of the wrong theme. */
export function getStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function getSystemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Sets the `data-theme` attribute index.css keys its light/dark overrides
    off of, and persists the choice so it survives a reload. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can throw in private/locked-down browsing - the theme still
    // applies for this session, it just won't persist across a reload.
  }
}
