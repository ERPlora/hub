// What a toast covers of the screen under it, read as the browser hit-tests a tap: the controls under its pill (what a
// tap would reach with the toasts left out), those whose tap the toast takes instead, and whether the screen had a band
// as high as the toast, from its edge to the other end of its room, clear of every control.
import type { Page } from '@playwright/test';

/** The room a toast keeps from a control beside it, which a band clear for it has to hold too. */
const GAP_PX = 12;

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
  /** Those of them whose tap lands on the toast instead. */
  stolen: string[];
  /** The stack lets taps through to the screen: it found no room clear of the screen's controls. */
  seeThrough: boolean;
  /** Some band as high as the pill and its room from a control, from where it stands to the far end of the stack's
   *  room, has no control across it. */
  room: boolean;
}

function coverInPage({ controls, edge, gap }: { controls: string; edge: Edge; gap: number }): Cover {
  const stacks = [...document.querySelectorAll('[data-testid="toast-stack"]')];
  const stack = document.querySelector(`[data-testid="toast-stack"][data-position="${edge}"]`);
  const front = stack?.querySelector('[data-testid="toast"] .ep-toast__body');
  if (!stack || !front) throw new Error(`coverOf(): no toast at the ${edge} edge`);
  const pill = front.getBoundingClientRect();
  const beneath = (x: number, y: number) =>
    document.elementsFromPoint(x, y).find((el) => !stacks.some((stack) => stack.contains(el)))?.closest(controls) ?? null;
  const name = (el: Element) => `${el.tagName.toLowerCase()}#${el.getAttribute('data-testid') ?? ''} «${(el.textContent ?? '').trim().slice(0, 30)}»`;
  const xs: number[] = [];
  for (let x = pill.left + 2; x < pill.right - 1; x += 8) xs.push(x);
  const covered = new Set<string>();
  const stolen = new Set<string>();
  for (let y = pill.top + 2; y < pill.bottom - 1; y += 6) {
    for (const x of xs) {
      const control = beneath(x, y);
      if (!control) continue;
      covered.add(name(control));
      const reached = document.elementFromPoint(x, y);
      if (reached && stack.contains(reached)) stolen.add(name(control));
    }
  }
  let room = covered.size === 0;
  const box = stack.getBoundingClientRect();
  const inward = edge === 'bottom' ? -4 : 4;
  const inside = (y: number) => (edge === 'bottom' ? y >= box.top : y <= box.bottom);
  for (let y = edge === 'bottom' ? pill.bottom - 1 : pill.top + 1, clear = 0; !room && inside(y); y += inward) {
    clear = xs.some((x) => beneath(x, y)) ? 0 : clear + 4;
    room = clear >= pill.height + gap;
  }
  return { covered: [...covered], stolen: [...stolen], seeThrough: stack.classList.contains('is-see-through'), room };
}

/** What the front toast at `edge` covers of the screen on view now. */
export const coverOf = (page: Page, edge: Edge): Promise<Cover> => page.evaluate(coverInPage, { controls: CONTROLS, edge, gap: GAP_PX });
