// What a toast covers of the screen under it, read as the browser hit-tests a tap: the controls under its pill (what a
// tap would reach with the toasts left out), those whose tap the pill takes instead and those a button of the toast
// takes («Undo», close), and whether the screen had a band as high as the toast, within the short stretch a stack may move
// from its edge and its half of the window, clear of every control. And, with a toast at each edge, whether they overlap
// and whether a tap on «Undo» reaches it.
import type { Page } from '@playwright/test';

/** The room a toast keeps from a control beside it, which a band clear for it has to hold too. */
const GAP_PX = 12;
/** How far a stack may move from its edge to clear the controls under it. */
const STRETCH_PX = 120;

/** Whatever a tap acts on. */
const CONTROLS = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'ion-button',
  'ion-back-button',
  'ion-menu-button',
  'ion-fab-button',
  'ion-tab-button',
  'ion-segment-button',
  'ion-item[button]',
  'ion-item[href]',
  'ion-input',
  'ion-textarea',
  'ion-select',
  'ion-searchbar',
  'ion-toggle',
  'ion-checkbox',
  'ion-radio',
  'ion-range',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** The edge of the window a stack of toasts stands on. */
export type Edge = 'bottom' | 'top';

export interface Cover {
  /** The controls under the front toast's pill, each by its tag, `data-testid` and first words. */
  covered: string[];
  /** Those of them whose tap lands on the pill instead. */
  stolen: string[];
  /** Those of them whose tap lands on a button of the toast («Undo», close). */
  takenByButton: string[];
  /** The stack lets taps through to the screen: it found no room clear of the screen's controls. */
  seeThrough: boolean;
  /** Some band as high as the pill and its room from a control, from where it stands to as far as a stack may move,
   *  has no control across it. */
  room: boolean;
}

interface Measure {
  controls: string;
  edge: Edge;
  gap: number;
  stretch: number;
}

function coverInPage({ controls, edge, gap, stretch }: Measure): Cover {
  const stacks = [...document.querySelectorAll('[data-testid="toast-stack"]')];
  const stack = document.querySelector(`[data-testid="toast-stack"][data-position="${edge}"]`);
  const front = stack?.querySelector('[data-testid="toast"] .ep-toast__body');
  if (!stack || !front) throw new Error(`coverOf(): no toast at the ${edge} edge`);
  const pill = front.getBoundingClientRect();
  const beneath = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => !stacks.some((each) => each.contains(el)))?.closest(controls) ?? null;
  const name = (el: Element) => `${el.tagName.toLowerCase()}#${el.getAttribute('data-testid') ?? ''} «${(el.textContent ?? '').trim().slice(0, 30)}»`;
  const xs: number[] = [];
  for (let x = pill.left + 2; x < pill.right - 1; x += 8) xs.push(x);
  const [covered, stolen, takenByButton] = [new Set<string>(), new Set<string>(), new Set<string>()];
  for (let y = pill.top + 2; y < pill.bottom - 1; y += 6) {
    for (const x of xs) {
      const control = beneath(x, y);
      if (!control) continue;
      covered.add(name(control));
      const reached = document.elementFromPoint(x, y);
      if (reached && stack.contains(reached)) (reached.closest('ion-button') ? takenByButton : stolen).add(name(control));
    }
  }
  // Rows read from the pill's edge inward, as far as a stack may move: a run clear of controls as high as it fits it.
  const hasRoom = (): boolean => {
    const box = stack.getBoundingClientRect();
    const middle = (box.top + box.bottom) / 2;
    const ys: number[] = [];
    if (edge === 'bottom') for (let y = pill.bottom - 1; y >= Math.max(middle, pill.bottom - stretch - pill.height); y -= 4) ys.push(y);
    else for (let y = pill.top + 1; y <= Math.min(middle, pill.top + stretch + pill.height); y += 4) ys.push(y);
    let clear = 0;
    return ys.some((y) => (clear = xs.some((x) => beneath(x, y)) ? 0 : clear + 4) >= pill.height + gap);
  };
  const room = covered.size === 0 || hasRoom();
  const seeThrough = stack.classList.contains('is-see-through');
  return { covered: [...covered], stolen: [...stolen], takenByButton: [...takenByButton], seeThrough, room };
}

/** What the front toast at `edge` covers of the screen on view now. */
export const coverOf = (page: Page, edge: Edge): Promise<Cover> =>
  page.evaluate(coverInPage, { controls: CONTROLS, edge, gap: GAP_PX, stretch: STRETCH_PX });

/** A toast at each edge at once: whether they overlap, whether each keeps to its half of the window, and whether a tap
 *  in the middle of the bottom one's «Undo» reaches it. */
export interface Pair {
  overlap: boolean;
  halves: boolean;
  undoReached: boolean;
}

function pairInPage(): Pair {
  const pillAt = (edge: Edge) => {
    const pill = document.querySelector(`[data-testid="toast-stack"][data-position="${edge}"] [data-testid="toast"] .ep-toast__body`);
    if (!pill) throw new Error(`pairOf(): no toast at the ${edge} edge`);
    return pill;
  };
  const [bottom, top] = [pillAt('bottom').getBoundingClientRect(), pillAt('top').getBoundingClientRect()];
  const overlap = bottom.left < top.right && top.left < bottom.right && bottom.top < top.bottom && top.top < bottom.bottom;
  const middle = window.innerHeight / 2;
  const undo = pillAt('bottom').querySelector('.ep-toast__action');
  if (!undo) throw new Error('pairOf(): the bottom toast has no «Undo»');
  const box = undo.getBoundingClientRect();
  const reached = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
  return { overlap, halves: bottom.top >= middle && top.bottom <= middle, undoReached: !!reached && undo.contains(reached) };
}

/** The two front toasts on screen now, one at each edge. */
export const pairOf = (page: Page): Promise<Pair> => page.evaluate(pairInPage);
