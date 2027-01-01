// The sticky top bar's real height in `--ws-bar-height`, for site.css to land a jump to a category or a section just
// under it: a long name puts the bar on two rows on a phone, and its open menu makes it taller still.
export function followBarHeight(
  doc: Document = document,
  Observer: typeof ResizeObserver | undefined = globalThis.ResizeObserver,
): void {
  const bar = doc.querySelector<HTMLElement>('header[data-ep-section="topbar"]');
  if (!bar) return;
  const carry = () => doc.documentElement.style.setProperty('--ws-bar-height', `${bar.getBoundingClientRect().height}px`);
  carry();
  if (Observer) new Observer(carry).observe(bar);
}
