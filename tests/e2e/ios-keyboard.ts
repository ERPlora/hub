// The on-screen keyboard of an iPhone as a page sees it: it covers the bottom of the screen and shrinks only the part of
// the page in view (`visualViewport`), never the window. Playwright's WebKit has no keyboard on screen, so
// `withIphoneKeyboard` puts a stand-in for `visualViewport` in the page before its first script, and `keyboardUp` and
// `keyboardDown` move it the way the keyboard does.
import type { BrowserContext, Locator, Page } from '@playwright/test';

/** Safari on an iPhone, as it names itself: Ionic tells an iPhone by it. */
export const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';

interface KeyboardDriver {
  up(height: number, panned: number): void;
  down(): void;
}

/** Every page of `context` gets the stand-in `visualViewport`, with no keyboard up. */
export async function withIphoneKeyboard(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const view = new EventTarget();
    let covered = 0;
    let offsetTop = 0;
    const handlers: Record<string, EventListener | null> = { resize: null, scroll: null };
    const readOnly = (get: () => number) => ({ get, configurable: true });
    Object.defineProperties(view, {
      width: readOnly(() => window.innerWidth),
      height: readOnly(() => window.innerHeight - covered),
      offsetTop: readOnly(() => offsetTop),
      offsetLeft: readOnly(() => 0),
      pageTop: readOnly(() => window.scrollY),
      pageLeft: readOnly(() => window.scrollX),
      scale: readOnly(() => 1),
    });
    for (const kind of Object.keys(handlers)) {
      Object.defineProperty(view, `on${kind}`, {
        get: () => handlers[kind],
        set: (handler: EventListener | null) => {
          if (handlers[kind]) view.removeEventListener(kind, handlers[kind]);
          handlers[kind] = handler;
          if (handler) view.addEventListener(kind, handler);
        },
      });
    }
    Object.defineProperty(window, 'visualViewport', { get: () => view, configurable: true });
    const driver: KeyboardDriver = {
      up: (height, panned) => {
        covered = height;
        offsetTop = panned;
        view.dispatchEvent(new Event('resize'));
      },
      down: () => {
        covered = 0;
        offsetTop = 0;
        view.dispatchEvent(new Event('resize'));
      },
    };
    (window as unknown as { __iphoneKeyboard: KeyboardDriver }).__iphoneKeyboard = driver;
  });
}

/** The keyboard comes up `height` px tall over the bottom of the screen; `panned`, how far down the page Safari has moved
 *  the part in view, as it does to show a field low on it. */
export async function keyboardUp(page: Page, height: number, panned = 0): Promise<void> {
  await page.evaluate(([h, p]) => (window as unknown as { __iphoneKeyboard: KeyboardDriver }).__iphoneKeyboard.up(h, p), [height, panned] as const);
}

export async function keyboardDown(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __iphoneKeyboard: KeyboardDriver }).__iphoneKeyboard.down());
}

/** Where the field of `box` is against the part of the page the keyboard leaves in view, and whether a finger on its
 *  middle lands on it (nothing of the page painted over it). The field is the box's Ionic element: while Ionic moves a
 *  box into view it shrinks the box itself away and paints a copy where it was. The list a search box opens (a popover)
 *  covers the page with its see-through backdrop, which does not hide the box: what matters is its list. */
export function placeOf(box: Locator): Promise<{ top: number; bottom: number; inView: number; reached: boolean; hit: string }> {
  return box.evaluate((el) => {
    const view = window.visualViewport!;
    const field = el.closest('ion-input, ion-textarea') ?? el;
    const { left, top, width, height, bottom } = field.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const seeThrough = (layer: Element) => layer.shadowRoot?.elementFromPoint(x, y)?.tagName === 'ION-BACKDROP';
    const hit = document.elementsFromPoint(x, y).find((layer) => !seeThrough(layer));
    return {
      top: Math.round(top),
      bottom: Math.round(bottom),
      inView: Math.round(view.offsetTop + view.height),
      reached: !!hit && (field.contains(hit) || hit.contains(field)) && !hit.classList.contains('cloned-input'),
      hit: hit ? `${hit.tagName.toLowerCase()}.${[...hit.classList].join('.')}` : 'nothing',
    };
  });
}

/** Where the open list of the search box `box` is, against the part of the page the keyboard leaves in view and against its
 *  field: `gap` is the air between the two, negative when the list covers the field. */
export function placeOfList(box: Locator): Promise<{ top: number; bottom: number; inViewFrom: number; inViewTo: number; gap: number }> {
  return box.evaluate((el) => {
    const view = window.visualViewport!;
    const field = el.closest('ion-input')!.getBoundingClientRect();
    const list = document.querySelector('ion-popover:not(.overlay-hidden)')!.shadowRoot!.querySelector('.popover-content')!.getBoundingClientRect();
    return {
      top: Math.round(list.top),
      bottom: Math.round(list.bottom),
      inViewFrom: Math.round(view.offsetTop),
      inViewTo: Math.round(view.offsetTop + view.height),
      gap: Math.round(Math.max(field.top - list.bottom, list.top - field.bottom)),
    };
  });
}
