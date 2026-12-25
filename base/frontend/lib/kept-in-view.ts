/** The first of these and the page is the person's. */
const ACTS = ['pointerdown', 'wheel', 'keydown'] as const;

/** Calls `show`, which brings something of the page into view, and again each time `box` changes size with what loads,
 *  until the person touches the page or what this returns is called. Safari does not keep what is on view in its place
 *  when something above it grows or goes away. */
export function keptInView(box: Element, show: () => void): () => void {
  const observer = new ResizeObserver(show);
  const stop = (): void => {
    observer.disconnect();
    for (const act of ACTS) window.removeEventListener(act, stop, { capture: true });
  };
  observer.observe(box);
  for (const act of ACTS) window.addEventListener(act, stop, { capture: true, passive: true });
  return stop;
}
