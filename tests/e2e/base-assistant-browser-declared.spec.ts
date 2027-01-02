// What the app of a write declares that the person must see before the yes is on the card of the assistant of the browser,
// worked out by the Hub: the sentence to read out to a customer, the apps that go off with another and the change of a
// charge in cash. The model is a script (assistant-browser-script.ts) whose sentence never says any of it. An app another
// one needs draws no card: the model hears which one goes off first. Everything is cancelled: nothing changes.
// flow: BASE-F23 BASE-F144 CUSTOMER-F14 SALE-F01
import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { type Call, heardIn, scripted } from './assistant-browser-script';
import { VIEWPORTS } from './assistant-card-helpers';
import { ask, askForACard, cancel, card, lastAnswer, openBrowserPanelAtHome, ownerIn } from './assistant-panel';
import { capture } from './captures';
import { cleanUp, e2eName, spanishMobile } from './customer-helpers';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow } from './page-on-view';
import { post } from './pricing-helpers';
import { A } from './stack';

const SENTENCE = 'Quiero recibir ofertas y novedades de este negocio por este canal. Puedo darme de baja cuando quiera.';
const SAID = 'Lo que pide la persona';
const turnedOn: string[] = [];

/** The apps of this file, turned on before the first test or off again after the last. */
async function asOwner(browser: Browser, what: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, A, '/');
  await what(page);
  await context.close();
}

test.beforeAll(({ browser }) => asOwner(browser, (page) => turnOnMissing(page.context(), A, ['customer', 'sale', 'reservation', 'online_booking'], turnedOn)));
test.beforeEach(cleanUp);
test.afterAll(async ({ browser }) => {
  cleanUp();
  await asOwner(browser, (page) => turnOffTurnedOn(page.context(), A, turnedOn));
});

const write = (operation: string, input: Record<string, unknown>): Call => ['hub_write', { operation, input, summary: SAID }];

/** The card of `call` says each of `lines` at every size, with nothing cut, and is cancelled. */
async function cardSays(page: Page, call: Call, lines: string[], key: string): Promise<void> {
  await scripted(page, [[call]]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBrowserPanelAtHome(page);
  await askForACard(page, SAID);
  for (const { label, width, height } of VIEWPORTS) {
    await page.setViewportSize({ width, height });
    for (const line of lines) await expect(card(page)).toContainText(line);
    expect(await horizontalOverflow(page)).toBe(0);
    await capture(page, `hub-5706-${key}-${label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await cancel(page);
}

test('CUSTOMER-F14 — the card of a consent has the whole sentence to read out', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const carmen = await post<{ name: string }>(context, '/customer/customers', { name: e2eName('Carmen Ruiz'), phone: spanishMobile() });
  const call = write('customer.consent.grant', { customer: carmen.name, channel: 'whatsapp', source: 'counter' });
  await cardSays(page, call, [`Cliente: ${carmen.name}`, `Léelo en voz alta: ${SENTENCE}`], 'consent');
  await context.close();
});

test('BASE-F23 — the card of turning an app off names the apps that go off with it', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const along = 'Otras apps: Citas y Servicios se desactivan con ella: solo las necesitaba Reservas online.';
  await cardSays(page, write('base.app.disable', { app: 'online_booking' }), ['App: Reservas online', along], 'app-off');
  await context.close();
});

test('BASE-F23 — an app another one needs draws no card: the model hears which goes off first', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const seen = await scripted(page, [[write('base.app.disable', { app: 'table' })]]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBrowserPanelAtHome(page);
  await ask(page, SAID);
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(card(page)).toBeHidden();
  expect(heardIn(seen, 1)[0]).toMatchObject({ error: { code: 'base.app_required', message: expect.stringContaining('Reservas') }, card_shown: false });
  await context.close();
});

test('SALE-F01 — the card of a charge in cash says its total and its change', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const check = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: 'E2E 5706', open_lines: [{ name: 'Menú del día', unit_price: 1070, tax_category_key: 'restaurant.food' }] });
  expect(check.status, JSON.stringify(check.data)).toBeLessThan(300);
  try {
    const call = write('sale.sale.complete', { order_id: check.data.id, payments: [{ method: 'cash', tendered: 5000 }] });
    await cardSays(page, call, ['Total: 10,70', 'Entregado: 50,00', 'Cambio: 39,30'], 'cash');
  } finally {
    await api(context, A, 'POST', '/sale/orders/void', { order_id: check.data.id });
    await context.close();
  }
});
