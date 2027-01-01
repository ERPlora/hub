// Where a click lands: for a helper that presses whichever of two things a folding bar or row shows when the click goes
// through (`rowAction` of service-helpers.ts, `pressAssistant` of topbar.ts), never the one it saw a moment before; and
// a tablet's repeated tap, the second one on the same spot of the screen whatever is there by then (`tapTwice` once the
// server answered the first, `touchTwice` 0.15 s after the first, `doubleTap` as a busy tablet attends that touch,
// `doubleTapSaving` on a button that saves a file).
import { expect, type Locator, type Page, type Route } from '@playwright/test';

import { settled } from './still';

/** A tap of its own on a button just tapped comes later than a double tap (the shell's `DOUBLE_TAP_MS` of `@erplora/ui`,
 *  500 ms, counted from when the finger touched): sooner, the shell takes it for the repeat of the first. A person never
 *  taps again that soon on purpose; a test waits this long before it does. */
export async function afterADoubleTap(page: Page): Promise<void> {
  await page.waitForTimeout(600);
}

/** Clicks `target` and says the `data-testid` of what the click landed on. A locator that matches either of two things
 *  (`a.or(b)`) is resolved again on each try, so the answer is what was there when the click went through: a click
 *  Playwright held back, because something else was under the pointer, never reaches the page's listeners. */
export async function clickLanding(page: Page, target: Locator): Promise<string | null> {
  type Landing = Window & { e2eClickLanding?: string | null };
  await page.evaluate(() => {
    const record = (event: Event) => {
      (window as Landing).e2eClickLanding = (event.target as Element | null)?.closest('[data-testid]')?.getAttribute('data-testid') ?? null;
    };
    (window as Landing).e2eClickLanding = undefined;
    document.addEventListener('click', record, { capture: true, once: true });
  });
  await target.click();
  return page.evaluate(() => (window as Landing).e2eClickLanding ?? null);
}

type Sent = { method(): string; url(): string; response(): Promise<{ status(): number } | null> };

/** Collects the answers to every POST `page` sends to `route` until `stop()`; `answers` grows as they go out. */
function postsTo(page: Page, route: string): { answers: Array<Promise<number>>; stop(): void } {
  const ours = (url: string) => new URL(url).pathname === `/api${route}`;
  const answers: Array<Promise<number>> = [];
  const watch = (sent: Sent) => {
    if (sent.method() === 'POST' && ours(sent.url())) answers.push(sent.response().then((r) => r?.status() ?? 0));
  };
  page.on('request', watch);
  return { answers, stop: () => page.off('request', watch) };
}

/** Taps `button` where it is, waits for the server's answer to `route` and taps the same spot again; then waits for every
 *  answer to that route and for the page to settle. Gives the statuses the server answered, in order. */
export async function tapTwice(page: Page, button: Locator, route: string): Promise<number[]> {
  const ours = (url: string) => new URL(url).pathname === `/api${route}`;
  const { answers, stop } = postsTo(page, route);
  try {
    const box = (await button.boundingBox())!;
    const answered = page.waitForResponse((r) => r.request().method() === 'POST' && ours(r.url()));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await answered;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const statuses = await Promise.all(answers);
    await settled(page);
    return statuses;
  } finally {
    stop();
  }
}

/** In the page, as a tablet busy with an action attends a touch: a tap that lands while `button` is off (and Ionic lets
 *  it fall through to whatever is under it) waits until the button is on again and then reaches it, with the time the
 *  finger touched: the tablet finds what is under the finger only when it gets to the touch. Gives the function that
 *  stops it. */
async function attendLate(button: Locator): Promise<() => Promise<void>> {
  type Late = Window & { e2eAttendLate?: (event: MouseEvent) => void };
  await button.evaluate((host: HTMLElement & { disabled?: boolean }) => {
    const hold = (event: MouseEvent) => {
      if (!event.isTrusted || host.disabled !== true) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      const { clientX, clientY, timeStamp } = event;
      const deliver = () => {
        if (host.disabled === true) return void requestAnimationFrame(deliver);
        const late = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, clientX, clientY, detail: 1 });
        Object.defineProperty(late, 'timeStamp', { value: timeStamp });
        host.dispatchEvent(late);
      };
      requestAnimationFrame(deliver);
    };
    (window as Late).e2eAttendLate = hold;
    window.addEventListener('click', hold, true);
  });
  return () =>
    button.page().evaluate(() => {
      const hold = (window as Late).e2eAttendLate;
      if (hold) window.removeEventListener('click', hold, true);
    });
}

/** Two touches on the middle of `button`, the second `gapMs` after the first: 0.15 s, as the QA's tablet repeats a tap.
 *  Needs a context with `hasTouch`. */
export async function touchTwice(page: Page, button: Locator, gapMs = 150): Promise<void> {
  // Where the button rests: a dialog still sliding in would put it below the screen.
  await button.click({ trial: true });
  const box = (await button.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const first = Date.now();
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(Math.max(0, gapMs - (Date.now() - first)));
  await page.touchscreen.tap(x, y);
}

/** A person's double click on the middle of `button`: a click and, `gapMs` later, one the browser counts as the second
 *  of a double click (`detail` 2). Locator's `dblclick` sends both at once, sooner than a hand does, and `mouse.click`
 *  with `clickCount: 2` sends a whole double click of its own. */
export async function doubleClick(page: Page, button: Locator, gapMs = 150): Promise<void> {
  await button.click({ trial: true });
  const box = (await button.boundingBox())!;
  const first = Date.now();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(Math.max(0, gapMs - (Date.now() - first)));
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
}

/** The double tap of a tablet that repeats a tap, as the QA's tablet on `pre` does it: two touches on the middle of
 *  `button`, the second `gapMs` after the first; each POST to `route` takes `latencyMs` to come back. A tablet busy with
 *  the action (`late`) takes a touch that lands while the button is off only once it is on again; one that is not takes
 *  it when it lands, and a button that is off by then lets it fall through to whatever is under it. Waits for every
 *  answer to those POSTs and for the page to settle; gives their statuses, in order. Needs a context with `hasTouch`. */
export async function doubleTap(
  page: Page,
  button: Locator,
  route: string,
  { gapMs = 150, latencyMs = 300, late = true } = {},
): Promise<number[]> {
  const path = `/api${route}`;
  const slow = async (sent: Route) => {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    await sent.fallback();
  };
  const matches = (url: URL) => url.pathname === path;
  await page.route(matches, slow);
  const { answers, stop } = postsTo(page, route);
  const stopAttending = late ? await attendLate(button) : async () => undefined;
  try {
    await touchTwice(page, button, gapMs);
    await expect.poll(() => answers.length, { message: `the double tap sent no POST to ${route}` }).toBeGreaterThan(0);
    // A second POST, if the page sends one, leaves right after the first answer: wait for it to come back too.
    await answers[0];
    await page.waitForTimeout(latencyMs);
    await settled(page);
    return await Promise.all(answers);
  } finally {
    stop();
    await stopAttending();
    await page.unroute(matches, slow);
  }
}

/** The same double tap on a button that saves a file, which sends no command: waits until `saved` counts a file, then
 *  as long as a second one would take to come out after it, and for the page to settle; gives what `saved` counts
 *  then. Needs a context with `hasTouch`. */
export async function doubleTapSaving(page: Page, button: Locator, saved: () => Promise<number>, { gapMs = 150 } = {}): Promise<number> {
  await touchTwice(page, button, gapMs);
  await expect.poll(saved, { message: 'the double tap saved no file' }).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  await settled(page);
  return saved();
}
