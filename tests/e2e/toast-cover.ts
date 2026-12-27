// What a notice of the shell (a toast, the card of a new notice) covers of the screen under it, read as the browser
// hit-tests a tap: the controls under it (what a tap would reach with the notices left out), those whose tap the notice
// takes instead and those a button of the notice takes («Undo», close), and whether the screen had a band as high as
// the notice, within the short stretch it may move from its edge and its half of the window, clear of every control.
// And, with a toast at each edge, whether they overlap and whether a tap on «Undo» reaches it.
import { type Page, test } from '@playwright/test';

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
  /** The controls under the notice (the front toast's pill, the card), each by its tag, `data-testid` and first words. */
  covered: string[];
  /** Those of them whose tap lands on the notice instead. */
  stolen: string[];
  /** Those of them whose tap lands on a button of the notice («Undo», close). */
  takenByButton: string[];
  /** The notice lets taps through to the screen: it found no room clear of the screen's controls. */
  seeThrough: boolean;
  /** Some band as high as the notice and its room from a control, from where it stands to as far as it may move, has
   *  no control across it. */
  room: boolean;
}

/** The notice a measure reads: its box, what holds it, what holds every notice of the shell (left out when reading the
 *  screen under it), what says it lets taps through, the box whose half it keeps to (the window without one) and its edge. */
interface Target {
  notice: string;
  own: string;
  holders: string;
  seeThrough: string;
  room: string | null;
  edge: Edge;
}

interface Measure extends Target {
  controls: string;
  gap: number;
  stretch: number;
}

const HOLDERS = '[data-testid="toast-stack"], .action-arrival-layer';

const toastAt = (edge: Edge): Target => {
  const stack = `[data-testid="toast-stack"][data-position="${edge}"]`;
  return { notice: `${stack} [data-testid="toast"] .ep-toast__body`, own: stack, holders: HOLDERS, seeThrough: `${stack}.is-see-through`, room: stack, edge };
};

/** The card of a new notice, under the bar at the top. */
const ARRIVAL: Target = {
  notice: '[data-testid="action-arrival"]:not(.action-arrival-ghost)',
  own: '.action-arrival-layer',
  holders: HOLDERS,
  seeThrough: '[data-testid="action-arrival"].is-see-through',
  room: null,
  edge: 'top',
};

function coverInPage({ controls, notice, own, holders, seeThrough, room, edge, gap, stretch }: Measure): Cover {
  const all = [...document.querySelectorAll(holders)];
  const stack = document.querySelector(own);
  const front = document.querySelector(notice);
  if (!stack || !front) throw new Error(`coverOf(): no ${notice} on screen`);
  const pill = front.getBoundingClientRect();
  const beneath = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => !all.some((each) => each.contains(el)))?.closest(controls) ?? null;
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
  // Rows read every pixel from the pill's edge inward, as far as a stack may move: a run clear of controls as high as it
  // fits it, measured from its first row to its last, the height it surely spans. Rows a few pixels apart would leave up
  // to a step of the room the shell finds unread.
  const hasRoom = (): boolean => {
    const box = room ? stack.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const middle = (box.top + box.bottom) / 2;
    const ys: number[] = [];
    if (edge === 'bottom') for (let y = pill.bottom - 1; y >= Math.max(middle, pill.bottom - stretch - pill.height); y -= 1) ys.push(y);
    else for (let y = pill.top + 1; y <= Math.min(middle, pill.top + stretch + pill.height); y += 1) ys.push(y);
    let from: number | undefined;
    return ys.some((y) => {
      from = xs.some((x) => beneath(x, y)) ? undefined : (from ?? y);
      return from !== undefined && Math.abs(y - from) >= pill.height + gap;
    });
  };
  const clear = covered.size === 0 || hasRoom();
  const through = document.querySelector(seeThrough) !== null;
  return { covered: [...covered], stolen: [...stolen], takenByButton: [...takenByButton], seeThrough: through, room: clear };
}

/** What the front toast at `edge` covers of the screen on view now. */
export const coverOf = (page: Page, edge: Edge): Promise<Cover> =>
  page.evaluate(coverInPage, { controls: CONTROLS, ...toastAt(edge), gap: GAP_PX, stretch: STRETCH_PX });

/** What the card of a new notice covers of the screen on view now. */
export const arrivalCoverOf = (page: Page): Promise<Cover> =>
  page.evaluate(coverInPage, { controls: CONTROLS, ...ARRIVAL, gap: GAP_PX, stretch: STRETCH_PX });

/** The words a fault says of the notice measured, and of its buttons. */
export const TOAST = { notice: 'the toast', buttons: '«Deshacer»' };
export const CARD = { notice: 'the card of a new notice', buttons: 'a button of the card' };
export type Notice = typeof TOAST;

/** What is wrong with `cover`: a tap the notice takes, a tap a button of it takes on a screen that had room for it, or
 *  a control it covers on a screen that had room clear of them. */
export function faults(where: string, cover: Cover, words: Notice = TOAST): string[] {
  const out = cover.stolen.map((control) => `${where}: ${words.notice} takes the tap meant for ${control}`);
  if (!cover.seeThrough) out.push(...cover.takenByButton.map((control) => `${where}: ${words.buttons} takes the tap meant for ${control}`));
  if (cover.covered.length && (!cover.seeThrough || cover.room)) {
    out.push(`${where}: ${words.notice} covers ${cover.covered.join(', ')} with room clear of every control on the screen`);
  }
  return out;
}

/** Where a button of the notice lies on a control of a screen with no room for it: declared, it keeps its own tap, and
 *  kept in the report as an annotation. */
export function declared(where: string, cover: Cover, words: Notice = TOAST): void {
  if (!cover.seeThrough) return;
  for (const control of cover.takenByButton) {
    test.info().annotations.push({ type: `${words.buttons} over a control, no room`, description: `${where}: ${control}` });
  }
}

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
