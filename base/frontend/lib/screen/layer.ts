// What a person has in front on the screen: the window on top or, without one, the page Ionic shows.

const WINDOWS = 'ion-modal, ion-popover, ion-alert, ion-action-sheet';
/** The pages of the router outlets; Ionic keeps the ones left behind in the DOM, hidden. */
const PAGES = 'ion-router-outlet > .ion-page';

export function isSeen(el: Element): boolean {
  return el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
}

export const clean = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

/** The words of `el` in one line, those of each element apart: `textContent` glues a title to the hint beside it. */
export function wordsOf(el: Node): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const words: string[] = [];
  while (walker.nextNode()) words.push(walker.currentNode.textContent ?? '');
  return clean(words.join(' '));
}

const depth = (el: Element): number => Number((el as HTMLElement).style.zIndex) || 0;

/** A window presented: Ionic marks a closed one `overlay-hidden`, and an inline one holds nothing until it opens. The
 *  assistant's own windows are not the screen. */
const isOpenWindow = (el: Element): boolean =>
  el.childElementCount > 0 && isSeen(el) && !el.matches('.overlay-hidden, [data-testid^="assistant"]');

const isShownPage = (el: Element): boolean => isSeen(el) && !el.matches('.ion-page-hidden, .ion-page-invisible');

/** The window on top, else the page shown (the deepest, for a page with an outlet of its own). */
export function topLayer(): HTMLElement | null {
  const windows = [...document.querySelectorAll<HTMLElement>(WINDOWS)].filter(isOpenWindow);
  const top = windows.sort((a, b) => depth(a) - depth(b)).at(-1);
  return top ?? [...document.querySelectorAll<HTMLElement>(PAGES)].filter(isShownPage).at(-1) ?? null;
}

export const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** About a frame: what is waited for is noticed as it happens. */
const CHECK_MS = 16;

/** Resolves once `happened` holds, or after `limit` ms; whether it held. */
export async function until(happened: () => boolean, limit: number): Promise<boolean> {
  const started = performance.now();
  while (!happened()) {
    if (performance.now() - started >= limit) return false;
    await wait(CHECK_MS);
  }
  return true;
}

/** Long enough for the page to answer what it just heard; what takes longer shows it is loading or moving. */
const QUIET_MS = 150;
const SETTLE_LIMIT_MS = 6000;

const isLoading = (): boolean => [...(topLayer()?.querySelectorAll('ion-spinner, ion-skeleton-text') ?? [])].some(isSeen);

/** A window or a page still sliding in or out changes nothing in the DOM until it ends. What turns forever, as a
 *  spinner, is the loading's. */
const isMoving = (): boolean =>
  typeof document.getAnimations === 'function' &&
  document.getAnimations().some((animation) => animation.playState === 'running' && Number.isFinite(animation.effect?.getComputedTiming().endTime));

/** Resolves once nothing on the screen has changed for a short silence, and nothing shows it is loading or is still
 *  moving, or after a limit. */
export async function settled(): Promise<void> {
  let changed = performance.now();
  const observer = new MutationObserver(() => (changed = performance.now()));
  observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
  try {
    await until(() => !isLoading() && !isMoving() && performance.now() - changed >= QUIET_MS, SETTLE_LIMIT_MS);
  } finally {
    observer.disconnect();
  }
}
