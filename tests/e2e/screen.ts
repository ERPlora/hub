// More of the screen on view: the taller tablet's size, Chrome's address bar over a tablet in landscape, where a
// window sits on the page, the icons it painted, the room a list row's text leaves above the row's line, one page header
// once a new size relays the shell out, the capture once it settled and nothing runs past its right edge, nothing of an
// open window past the sides of the screen, the same at each of the three sizes every screen is seen at, and Chrome on an
// Android tablet.
import { type Browser, type BrowserContext, type ElementHandle, expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { horizontalOverflow, shown } from './page-on-view';
import { untilStill } from './still';

/** The three sizes with the taller tablet, 834×1194. */
export const THREE_SIZES_TALL_TABLET = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1194 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** The three sizes a window is measured in: a low phone, a tablet and a desk. */
export const WINDOW_SIZES = [
  { label: '375x667', width: 375, height: 667 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1280x720', width: 1280, height: 720 },
] as const;

/** The three sizes a change to the interface is shown in when it is handed over: a low phone, a tablet and a desk. */
export const EVIDENCE_SIZES = [
  { label: '375x667', width: 375, height: 667 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1440x900', width: 1440, height: 900 },
] as const;

/** An Android tablet in landscape in Chrome, with the address bar shown: the page has 665 px of height, while `100vh`
 *  still counts the 721 px it would have without the bar. Open the page at `withoutBar`, then `underAddressBar`. */
export const CHROME_LANDSCAPE = { width: 1280, page: 665, withoutBar: 721 } as const;

/** The sizes a window that has to fit is measured at, besides the address bar: the same tablet with the page as low,
 *  and without the bar, the desktop, the tablet upright and the low phone. */
export const FIT_SIZES = [
  { width: 1280, height: 665 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

/** Chrome's address bar over a page opened `CHROME_LANDSCAPE.withoutBar` high: the page loses its height, `vh` does
 *  not. Removing the style it returns takes the bar away. */
export function underAddressBar(page: Page): Promise<ElementHandle> {
  const height = `${CHROME_LANDSCAPE.page}px !important`;
  return page.addStyleTag({ content: `body { height: ${height}; max-height: ${height}; }` });
}

/** The largest interface size of «My profile», a zoom on the page (`setThemeScale` of the shell). */
export const LARGEST_INTERFACE = 120;

/** The interface size of «My profile» as the shell paints it, for this page only: a zoom on <html>; the size the
 *  device remembers stays as it is. */
export async function interfaceSize(page: Page, percent: number): Promise<void> {
  await page.evaluate((zoom) => {
    document.documentElement.style.zoom = `${zoom}%`;
  }, percent);
}

/** Where the browser keeps the interface size «My profile» chose on this device (`setThemeScale` of the shell). */
export const INTERFACE_SIZE_KEY = 'erplora.device.interface-size';

/** The interface size this browser remembers, as «My profile» leaves it: painted from the next load of the page on. */
export async function rememberInterfaceSize(page: Page, percent: number): Promise<void> {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [INTERFACE_SIZE_KEY, String(percent)] as const);
}

export interface Box {
  top: number;
  bottom: number;
}

export interface WindowFit {
  /** The height the page has: the modal's own box, which covers it. */
  screen: number;
  /** Ionic's wrapper, in the modal's shadow root: the window the person sees. */
  window: Box;
  /** Each part asked for, by its name. */
  parts: Record<string, Box>;
}

/** Where the window of the `ion-modal` `modal` sits on the page, and each of its `parts` (a name, and a selector inside
 *  the modal). */
export function windowFit(modal: Locator, parts: Record<string, string>): Promise<WindowFit> {
  return modal.evaluate((el, selectors) => {
    const box = (part: Element | null | undefined, name: string): Box => {
      if (!part) throw new Error(`the window has no ${name}`);
      const { top, bottom } = part.getBoundingClientRect();
      return { top, bottom };
    };
    return {
      screen: el.getBoundingClientRect().height,
      window: box(el.shadowRoot?.querySelector('.modal-wrapper'), 'wrapper'),
      parts: Object.fromEntries(Object.entries(selectors).map(([name, selector]) => [name, box(el.querySelector(selector), name)])),
    };
  }, parts);
}

/** The window inside the page, and each part named in `onView` inside the window. */
export function expectWindowOnScreen(fit: WindowFit, onView: readonly string[], where: string): void {
  expect(fit.window.top, `the window starts on the screen ${where}`).toBeGreaterThanOrEqual(-0.5);
  expect(fit.window.bottom, `the window ends on the screen ${where}`).toBeLessThanOrEqual(fit.screen + 0.5);
  for (const name of onView) {
    const part = fit.parts[name];
    expect(part, `the window has a ${name}`).toBeDefined();
    expect(part.top, `the ${name} starts inside the window ${where}`).toBeGreaterThanOrEqual(fit.window.top - 0.5);
    expect(part.bottom, `the ${name} ends inside the window ${where}`).toBeLessThanOrEqual(fit.window.bottom + 0.5);
  }
}

/** How many pixels of what the open window `modal` (an `ion-modal`) holds run past the sides of the screen: 0 when all of
 *  it is on view. `horizontalOverflow` cannot see it: a window is pinned to the screen and grows with a part that will
 *  not shrink (a long name kept on one line) without the page ever scrolling sideways. */
export function windowPastTheSides(modal: Locator): Promise<number> {
  return modal.evaluate((el) => {
    const seen = [...el.querySelectorAll('*')].filter((part) => part.checkVisibility()).map((part) => part.getBoundingClientRect());
    const sides = seen.filter((box) => box.width > 0 && box.height > 0).flatMap((box) => [-box.left, box.right - window.innerWidth]);
    return Math.max(0, Math.ceil(Math.max(...sides, 0) - 0.5));
  });
}

/** At each of `sizes`, the open window (`measure`) fits the page with each part of `onView` inside it, captured as
 *  `<name>-<width>x<height>`. */
export async function expectWindowFitsAt(
  page: Page,
  check: {
    sizes: readonly { width: number; height: number }[];
    measure: () => Promise<WindowFit>;
    onView: readonly string[];
    name: string;
  },
): Promise<void> {
  for (const size of check.sizes) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    const at = await check.measure();
    expect(at.screen, `the page fills the window at ${label}`).toBe(size.height);
    expectWindowOnScreen(at, check.onView, `at ${label}`);
    await capture(page, `${check.name}-${label}`);
  }
}

/** One page header on screen once a new size relays the shell out (menu, tabs), never a second copy of the page under
 *  the first (as seen on Android); a window's or the side menu's header does not count. */
export async function oneHeaderOnScreen(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('ion-header')].filter((header) => {
            const box = header.getBoundingClientRect();
            const inside = box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth;
            return !header.closest('ion-modal, ion-menu') && box.height > 0 && inside;
          }).length,
      ),
    )
    .toBe(1);
}

/** Every `ion-icon` on screen: its name and whether its shadow root painted an `<svg>`. */
export async function iconStates(page: Page): Promise<{ name: string; painted: boolean }[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('ion-icon')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => ({
        name: el.getAttribute('name') ?? '(icon prop)',
        painted: !!el.shadowRoot?.querySelector('svg'),
      })),
  );
}

/** The room, in px, between the last line of a list row's text (its `ion-label`) and the line drawn under the row: the
 *  inset one under the item's inner box, or the full one under the whole item. */
export async function roomAboveRowLine(row: Locator): Promise<number> {
  return row.evaluate((item) => {
    const boxes = [...(item.shadowRoot?.querySelectorAll('.item-native, .item-inner') ?? [])];
    const lined = boxes.find((box) => Number.parseFloat(getComputedStyle(box).borderBottomWidth) > 0);
    const label = item.querySelector(':scope > ion-label');
    if (!lined || !label) throw new Error('Not a list row with a text and a line under it.');
    const text = label.lastElementChild ?? label;
    const line = lined.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(lined).borderBottomWidth);
    return line - text.getBoundingClientRect().bottom;
  });
}

/** Nothing past the right edge once the screen relaid out for its size. Right after `setViewportSize` the shell keeps
 *  the previous size's layout a frame or two: Ionic's split pane lets the side menu go on its next render, so a
 *  builder at 375 is 135 px wide for that moment and ran 17 px past the edge (hub#3774). A page that stays too wide
 *  still fails. */
async function fitsItsWidth(page: Page, message: string): Promise<void> {
  await expect.poll(() => horizontalOverflow(page), { message }).toBe(0);
}

/** The capture once the screen settled and nothing scrolls sideways. */
export async function settledCapture(page: Page, name: string): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await fitsItsWidth(page, `${name}: no sideways scroll`);
  await capture(page, name);
}

/** The page still, with nothing past its right edge at the size `label`, then captured as `name`. */
export async function capturedFitting(page: Page, name: string, label: string): Promise<void> {
  await untilStill(page);
  await fitsItsWidth(page, `no sideways scroll at ${label}`);
  await capture(page, name);
}

/** The three sizes every screen is seen at: a low phone, an Android tablet and a desk. */
export const THREE_SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

/** `what` on view at each of the three sizes with nothing past the right edge, captured as `<name>-<W>x<H>`; then back
 *  at the desk. */
export async function capturedAtEachSize(page: Page, name: string, what: string): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(shown(page).locator(`[data-testid=${what}]`).first()).toBeVisible();
    await fitsItsWidth(page, `${name} ${size.width}x${size.height}`);
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** Chrome's user agent on an Android tablet: what makes the Hub offer Android's ways, such as the sheet of a file field. */
export const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36';

/** Chrome on an Android tablet held upright (or at `viewport`): its user agent and a touch screen. */
export function androidTablet(browser: Browser, viewport = { width: 820, height: 1180 }): Promise<BrowserContext> {
  return browser.newContext({ userAgent: ANDROID_CHROME, hasTouch: true, viewport });
}
