// The page on view: the one the router shows (never a dialog over it), the screen under its windows, what it marks,
// what has the focus, what it shows while it loads, the sizes it is seen at, scrolling to what it paints again and how
// far it runs past its right edge.
import type { Locator, Page } from '@playwright/test';

/** The three sizes the e2e looks at a screen in: a phone, a tablet and a desk. */
export const THREE_SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** The three sizes with the low phone before them, where a text that only just fits a phone shows it first. */
export const FOUR_SIZES = [
  { label: '375', width: 375, height: 667 },
  ...THREE_SIZES,
] as const;

/** The sizes the fleet checks a screen at: desktop, tablet and a low phone. */
export const FLEET_SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

/** Ionic's overlays. An inline `ion-modal` wraps its content in an `.ion-page` of its own. */
const OVERLAYS = 'ion-modal, ion-popover, ion-alert, ion-action-sheet, ion-loading, ion-picker-legacy';

/**
 * The page shown by `IonRouterOutlet` (hidden pages stay in the DOM), never a dialog presented over it:
 * Ionic moves a presented modal to `ion-app`, after the pages, so the last visible `.ion-page` would be the
 * dialog's. A dialog is found with `page.locator('ion-modal[data-testid=…]')`, not here.
 */
export const shown = (page: Page): Locator =>
  page.locator(`.ion-page:not(.ion-page-hidden):not(:is(${OVERLAYS}) *)`).last();

/** The screen under the windows: the root outlet, which Ionic hides from a screen reader (`aria-hidden`) while a window
 *  is up and gives back only when the last window closes. */
export const screenOf = (page: Page): Locator =>
  page.locator('ion-app').locator('ion-router-outlet, #ion-view-container-root').first();

/** What a screen shows while it loads: a screen is measured once nothing of this is on view. */
export const LOADING = ['ion-spinner', 'ion-loading', 'ion-skeleton-text', '[aria-busy="true"]', '[data-testid$="-loading"]']
  .map((selector) => `${selector}:visible`)
  .join(', ');

/** What the page on screen marks with this `data-testid`. */
export const testid = (page: Page, id: string): Locator => shown(page).locator(`[data-testid="${id}"]`);

/** What has the focus, by its `data-testid`, and the outline around it: `none` is no ring. */
export const focusedAndRing = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const box = document.activeElement;
    return box ? `${box.getAttribute('data-testid')} ${getComputedStyle(box).outlineStyle}` : '';
  });

/** What a selector of Ionic has chosen: its popover and its segment keep it in `value`. */
export const chosen = (selector: Locator): Promise<unknown> => selector.evaluate((element) => (element as HTMLElement & { value?: unknown }).value);

/** The room, in pixels, between the icon that opens a button and the text after it. */
export const iconTextGap = (button: Locator): Promise<number> =>
  button.evaluate((element) => {
    const icon = element.querySelector('ion-icon')!;
    const text = document.createRange();
    text.selectNodeContents([...element.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim())!);
    return text.getBoundingClientRect().left - icon.getBoundingClientRect().right;
  });

/** How many times `scrolledTo` looks again for an element the page painted again while it scrolled to it. */
const SCROLL_REPAINTS = 10;

/** How long each of those looks waits for an element that is not on the page: without a limit of its own Playwright waits
 *  until the test runs out of time. */
const SCROLL_TIMEOUT_MS = 30_000;

/** Playwright's error when the element an action took is gone from the page (painted again in its place). */
const notAttached = (error: unknown): boolean => error instanceof Error && error.message.includes('Element is not attached to the DOM');

/**
 * Scrolls to what `target` finds once it has stayed attached to the page through the scroll. Playwright's
 * `scrollIntoViewIfNeeded` takes the element once and keeps it (a click looks for it again; a scroll does not): right
 * after `page.setViewportSize`, a DataTable fits its columns to its new width a frame or more later (its box's
 * `ResizeObserver`), so a spec that checked the text in what the size before painted scrolls to a cell the table is
 * moving into or out of its opened row and fails with «Element is not attached to the DOM». This looks for it
 * again, as many times as the page paints it again (up to `SCROLL_REPAINTS`, then it fails saying so); any other error
 * fails the spec as before.
 */
export async function scrolledTo(target: Locator): Promise<void> {
  for (let repaints = 0; repaints < SCROLL_REPAINTS; repaints++) {
    try {
      await target.scrollIntoViewIfNeeded({ timeout: SCROLL_TIMEOUT_MS });
      return;
    } catch (error) {
      if (!notAttached(error)) throw error;
    }
  }
  throw new Error(`scrolledTo: ${String(target)} was painted again ${SCROLL_REPAINTS} times while scrolling to it`);
}

/**
 * How many pixels of the page lie past the right edge of their box, 0 when everything fits its width: the document's
 * and, in every `ion-content` (the shown page's, the pinned side menu's, an open sheet's), its scroll box, in its shadow
 * root (`part="scroll"`; a hidden one is 0 wide). Ionic pins the `body` to the window, so a screen that runs past the
 * right edge is cut inside its `ion-content` and the document never grows: the document alone read 0 with a 1600 px
 * block on a page at 390. The one «no horizontal scroll» measure of the e2e (`horizontal-overflow.test.ts` keeps it so).
 */
export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const boxes: Element[] = [document.documentElement];
    for (const content of document.querySelectorAll('ion-content')) {
      const scroll = content.shadowRoot?.querySelector('[part~="scroll"]');
      if (scroll) boxes.push(scroll);
    }
    return Math.max(0, ...boxes.map((box) => box.scrollWidth - box.clientWidth));
  });
}
