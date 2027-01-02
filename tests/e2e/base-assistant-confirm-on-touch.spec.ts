// The card that asks to type starts, on a touch screen, on what it confirms: the keyboard opens when the box is touched,
// never over a card nobody has read. With a mouse the box has the cursor. And what the assistant's answers and cards do
// with an app that is off and with the password: a button that goes there, and the card that turns the app on. The model is a
// script (played-turn.ts); every card is cancelled, so nothing changes.
// flow: BASE-F97 BASE-F98 BASE-F144
import { type Browser, type BrowserContext, type BrowserContextOptions, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { ask, askForACard, box, cancel, card, confirmationReady, openBrowserPanelAtHome, panel, send } from './assistant-panel';
import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { FLEET_SIZES, horizontalOverflow } from './page-on-view';
import { type Call, asks, call, playedTurn, says } from './played-turn';
import { A } from './stack';

const TURN = '**/api/assistant/browser/turn';
const TOUCH: BrowserContextOptions = { hasTouch: true, isMobile: true, viewport: { width: 1280, height: 680 } };
const turnedOn: string[] = [];

const write = (operation: string, app: string): Call =>
  call('write', 'hub_write', { operation, input: { app }, summary: 'Lo que pide la persona' });

async function spanishOwner(browser: Browser, options: BrowserContextOptions = {}): Promise<[BrowserContext, Page]> {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await login(page, A, '/');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  return [context, page];
}

test.beforeAll(async ({ browser }) => {
  const [context] = await spanishOwner(browser);
  await turnOnMissing(context, A, ['expense'], turnedOn);
  await context.close();
});
test.afterAll(async ({ browser }) => {
  const [context] = await spanishOwner(browser);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

const typed = (page: Page) => card(page).locator('[data-testid="assistant-confirm-input"] input');

async function captures(page: Page, name: string): Promise<void> {
  for (const { width, height } of FLEET_SIZES) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => horizontalOverflow(page)).toBe(0);
    await capture(page, `${name}-${width}x${height}`);
  }
}

test('BASE-F98 — on a touch screen the card that asks to type starts on what it confirms', async ({ browser }) => {
  const [context, page] = await spanishOwner(browser, TOUCH);
  playedTurn(page, TURN).script.push(asks(write('base.app.disable', 'expense')), says('No lo he hecho.'));
  await openBrowserPanelAtHome(page);
  await box(page).fill('Desactiva la app de Gastos');
  await send(page).tap();
  await expect(card(page)).toBeVisible();
  const message = card(page).locator('.ep-confirm-dialog__message');
  await expect(message).toBeFocused();
  await expect(message).toBeInViewport({ ratio: 1 });
  await expect(typed(page)).not.toBeFocused();
  await capture(page, 'hub-5731-touch-1280x680');
  await captures(page, 'hub-5731-touch');
  await typed(page).tap();
  await expect(typed(page)).toBeFocused();
  await cancel(page);
  await context.close();
});

test('BASE-F98 — with a mouse the card that asks to type has the cursor in its box', async ({ browser }) => {
  const [context, page] = await spanishOwner(browser);
  playedTurn(page, TURN).script.push(asks(write('base.app.disable', 'expense')), says('No lo he hecho.'));
  await openBrowserPanelAtHome(page);
  await askForACard(page, 'Desactiva la app de Gastos');
  await confirmationReady(page);
  await expect(typed(page)).toBeFocused();
  await capture(page, 'hub-5731-mouse');
  await cancel(page);
  await context.close();
});

test('BASE-F98 — the password of the account is a button that opens the account', async ({ browser }) => {
  const [context, page] = await spanishOwner(browser);
  const turn = playedTurn(page, TURN);
  await openBrowserPanelAtHome(page);
  const account = await page.evaluate(() => JSON.parse(document.getElementById('hub-home')!.textContent!).account_url as string);
  expect(account).toMatch(/^https?:\/\//);
  turn.script.push(says(`La contraseña con la que entras es la de tu cuenta de erplora.com: cámbiala en [Mi cuenta](${account}).`));
  await ask(page, 'Cámbiame la contraseña');
  const button = panel(page).getByTestId('assistant-go-outside');
  await expect(button).toHaveText(/Ir a Mi cuenta/);
  await expect(panel(page)).not.toContainText('No te fíes');
  await captures(page, 'hub-5710-account');
  const [opened] = await Promise.all([context.waitForEvent('page'), button.click()]);
  expect(opened.url() === 'about:blank' ? account : opened.url()).toContain(new URL(account).host);
  await context.close();
});

test('BASE-F144 — a step on the apps’ screen is «Ir a Apps», and turning one on is its card', async ({ browser }) => {
  const [context, page] = await spanishOwner(browser);
  expect((await api(context, A, 'POST', '/apps/disable', { app: 'expense' })).status).toBe(200);
  try {
    const turn = playedTurn(page, TURN);
    turn.script.push(says('Gastos está apagada. Enciéndela en [Apps › Añadir apps](/apps#all).'));
    await openBrowserPanelAtHome(page);
    await ask(page, 'Apúntame un gasto de 45 euros');
    await expect(panel(page).getByText('Ir a Apps')).toBeVisible();
    await expect(panel(page)).not.toContainText('/apps#all');
    await captures(page, 'hub-5704-apps-off');
    turn.script.push(asks(write('base.app.enable', 'expense')), says('No lo he hecho.'));
    await askForACard(page, 'Activa la app Gastos');
    await expect(card(page)).toContainText('Gastos');
    await captures(page, 'hub-5708-enable-card');
    await cancel(page);
  } finally {
    await turnOnMissing(context, A, ['expense'], []);
    await context.close();
  }
});
