/** GSAP tweens set inline styles directly and ignore the CSS
    prefers-reduced-motion override in index.css (that rule only kills CSS
    transitions/animations), so any GSAP-driven interaction created outside
    a gsap.matchMedia block - e.g. a hover handler wired with contextSafe -
    has to check this itself before animating. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
