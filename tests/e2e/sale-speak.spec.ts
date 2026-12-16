// The till's «Speak» key (apps/sale/WORKBOOK.md «Vender»), end to end
// with its real dependencies, as base-assistant.spec.ts sets them up: the Hub of this stack, its SaaS's gateway
// (`/internal/assistant/*`) and, behind it, the e2e's provider (assistant-provider.ts, started here). The browser's
// own speech recognition hears the words (speech.ts puts one in headless Chromium): they wait in
// the assistant's box with its panel open and nothing is asked until the person sends; then `DICTATION` asks for a
// write, which stops on its card. Offline, the key stays greyed and a tap says why. The SaaS must be seeded with this
// provider (README «El asistente»).
// flow: SALE-F01
// flow: BASE-F94
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { afterADoubleTap } from './click-landing';
import { login } from './login';
import { THREE_SIZES as VIEWPORTS } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { untilStill } from './still';
import { answers, box, cancel, card, panel, receipts, send } from './assistant-panel';
import { DICTATION } from './assistant-provider';
import { chats, panelSpec } from './provider-helpers';
import { endDictation, installSpeech, say } from '@erplora/ui/testing/speech';
import { toastSaying } from './toast-helpers';

const provider = panelSpec();

const key = (page: Page): Locator => page.locator('[data-testid="pos-speak"]');
// The native button inside `ion-button`, the one a screen reader announces: Ionic moves the key's `aria-*` onto it when
// it loads, so its state is read there and not on the host.
const announced = (page: Page): Locator => key(page).locator('button');
const asked = (): number => chats(provider()).length;
/** What the page asked the Hub about speech: nothing, since the browser itself hears the dictation. */
function speechAsked(page: Page): string[] {
  const urls: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/assistant\/(transcribe|speak)/.test(request.url())) urls.push(request.url());
  });
  return urls;
}
const status = (page: Page): Locator => page.locator('[data-testid="pos-speak-status"]');

async function till(page: Page): Promise<void> {
  await page.goto(`${A}/sale/pos`);
  await expect(key(page)).toBeVisible();
}

/** Speaks into the key: a tap listens and the words land in the box of the open panel while it still listens; the
 *  dictation then ends, as it does when nobody talks any more, and the words stay. A second tap stops it too, but on
 *  the phone the open panel covers the key, so it is not how every size ends a dictation. */
async function speak(page: Page): Promise<void> {
  // The key is the microphone alone: what it does is its accessible name and its tooltip.
  await expect(key(page)).toHaveText('');
  await expect(key(page)).toHaveAttribute('title', 'Speak');
  await expect(announced(page)).toHaveAccessibleName('Speak');
  await key(page).click();
  await expect(announced(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(announced(page)).toHaveAccessibleName('Stop');
  await expect(status(page)).toHaveText('Listening…');
  await say(page, DICTATION);
  await expect(box(page)).toHaveValue(DICTATION);
  await endDictation(page);
  await expect(announced(page)).toHaveAttribute('aria-pressed', 'false');
  // A stopped dictation keeps what it heard: the panel stays open with the words, and nothing is sent.
  await expect(panel(page)).toHaveAttribute('data-open', 'true');
  await expect(box(page)).toHaveValue(DICTATION);
}

/** Opens the till at each size, from the phone up, and does `at` there. */
async function atEachSize(page: Page, at: (size: (typeof VIEWPORTS)[number]) => Promise<void>): Promise<void> {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await till(page);
    await at(vp);
  }
}

/** Closes the panel and empties its box, so the next size dictates into an empty box. */
async function reset(page: Page): Promise<void> {
  await box(page).fill('');
  await panel(page).locator('[data-testid="assistant-close"]').click();
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
}

test('SALE-F01 / BASE-F94 — «Speak» dictates into the assistant: the words wait in its box with the panel open, and only «Send» asks, as the cashier', async ({ page }) => {
  await installSpeech(page);
  const speech = speechAsked(page);
  await login(page, A, '/sale/pos', EMPLOYEE);
  await atEachSize(page, async (vp) => {
    const questions = asked();
    await speak(page);
    // The browser heard it and nothing was asked: the person sees what was understood first.
    expect([asked(), speech]).toEqual([questions, []]);
    await expect(answers(page)).toHaveCount(0);
    await expect(announced(page)).toHaveAccessibleName('Speak');
    await untilStill(page);
    await page.screenshot({ path: shot(`FIX-SALE-POS-NO-SPEAK-KEY-${vp.label}`) });
    if (vp.label !== '1440') await reset(page);
  });

  // The cashier sends it: erplora.com answers. `DICTATION` asks for a write the cashier may not make, and the
  // assistant, acting as the cashier, does not make it and says so.
  const questions = asked();
  await send(page).click();
  await expect(answers(page)).toHaveCount(1, { timeout: 30_000 });
  await expect(receipts(page).last()).toContainText('Not done, not allowed: Create in Demo');
  expect(asked()).toBeGreaterThan(questions);
  await expect(card(page)).toBeHidden();
});

test('SALE-F01 / BASE-F94 — a write dictated by whoever may make it stops on its card; «Cancel» leaves it undone', async ({ page }) => {
  await installSpeech(page);
  await login(page, A, '/sale/pos');
  await page.setViewportSize({ width: 1440, height: 900 });
  await till(page);
  await speak(page);
  await expect(answers(page)).toHaveCount(0);
  await send(page).click();
  await expect(card(page)).toBeVisible({ timeout: 30_000 });
  await cancel(page);
  await expect(answers(page)).toHaveCount(1, { timeout: 30_000 });
});

test('SALE-F01 / BASE-F94 — offline, «Speak» stays greyed and a tap says why instead of listening; back online it dictates', async ({ page }) => {
  await installSpeech(page);
  const speech = speechAsked(page);
  await login(page, A, '/sale/pos', EMPLOYEE);
  await till(page);
  // The cashier's session, with the panel closed, for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`).
  if (process.env.E2E_SAVE_STORAGE_STATE) await page.context().storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await page.context().setOffline(true);
  await expect(announced(page)).toHaveAttribute('aria-disabled', 'true');
  // A person can tap a greyed key (it explains itself); Playwright does not tap what is `aria-disabled` unless forced.
  await key(page).click({ force: true });
  await expect(toastSaying(page, 'No connection: talking to the assistant needs the internet.')).toBeVisible();
  await expect(announced(page)).toHaveAttribute('aria-pressed', 'false');

  await page.context().setOffline(false);
  await expect(announced(page)).not.toHaveAttribute('aria-disabled', 'true');
  await speak(page);
  expect(speech).toEqual([]);
});

// The till can be opened with the connection already gone (the installed app, or coming back to it from another page):
// Ionic then takes the key's `aria-disabled` off the host as it loads, and the grey must not hang on it.
test('SALE-F01 — opened with no connection, «Speak» is greyed for the eye and for a screen reader', async ({ page }) => {
  await installSpeech(page);
  await login(page, A, '/sale/pos', EMPLOYEE);
  // The browser says there is no connection from the first script on, while the dev server still serves the page.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }));
  await atEachSize(page, async (vp) => {
    await expect(announced(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(key(page)).toHaveCSS('opacity', '0.6');
    await capture(page, `sale-speak-opened-offline-${vp.label}`);
  });
});

// The dictation is base's (`useDictation`); the key keeps
// its own offline guard, and a dictation stopped once the connection is gone goes through base's `cancel`.
test('SALE-F01 — a dictation stopped once the connection is gone is thrown away, and a toast says why', async ({ page }) => {
  await installSpeech(page);
  await login(page, A, '/sale/pos', EMPLOYEE);
  await atEachSize(page, async (vp) => {
    // The catalogue loaded, so the picture shows the till as the person sees it.
    await expect(page.locator('[data-testid="pos-grid-loading"]')).toBeHidden();
    await key(page).click();
    await expect(announced(page)).toHaveAccessibleName('Stop');
    await expect(status(page)).toHaveText('Listening…');
    await untilStill(page);
    await page.screenshot({ path: shot(`FIX-HUB-SALE-SPEAK-KEY-REPEATS-BASE-DICTATION-${vp.label}`) });

    await page.context().setOffline(true);
    // A dictation can always be stopped: the key is not greyed while it listens.
    await expect(announced(page)).not.toHaveAttribute('aria-disabled', 'true');
    await afterADoubleTap(page);
    await key(page).click();
    await expect(toastSaying(page, 'No connection: talking to the assistant needs the internet.')).toBeVisible();
    await expect(announced(page)).toHaveAccessibleName('Speak');
    await expect(announced(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(status(page)).toBeHidden();
    await expect(panel(page)).toHaveAttribute('data-open', 'false');

    await page.context().setOffline(false);
    await expect(announced(page)).not.toHaveAttribute('aria-disabled', 'true');
  });
});
