// flow: assistant-card (BASE-F97 BASE-F69 SALE-F17)
// The card names a record by what tells it from another, as its screen does: the device in hand that has no name by
// what it is and «El que estás usando», as Settings › Devices marks it (several unnamed ones read «Chrome · Linux»), and
// a check with no title by its amount and the hour it was opened, as «Cuentas abiertas» lists it (two empty checks are
// both «0,00 €»). Each card is cancelled: nothing changes, and the device gets its name back.
import { expect, type Page, test } from '@playwright/test';

import { literally, seenAtEachSize as seen, thisDeviceNamed } from './assistant-card-helpers';
import { askForACard, card, leave, openPanelInSpanish } from './assistant-panel';
import { A, api, login, OWNER, turnOnMissing } from './helpers';
import { panelSpec } from './provider-helpers';

panelSpec();

const KEY = 'FIX-HUB-2654-CARD-RECORD-NAMES';
/** A desktop Chrome on Linux, as the tablet's case: the stack's headless browser tells no browser a device is from. */
const CHROME_ON_LINUX = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const seenAtEachSize = (page: Page, line: RegExp, name: string): Promise<void> => seen(page, line, KEY, name);

async function askedFor(page: Page, tool: string, data: Record<string, unknown>): Promise<void> {
  await askForACard(page, `E2E-ASK ${tool} ${JSON.stringify(data)}`);
}

test('BASE-F97 BASE-F69 SALE-F17 — in Spanish the card names the device in hand and an untitled check as their screens', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: CHROME_ON_LINUX });
  const page = await context.newPage();
  // Fresh: a session kept from another context would bring that context's device back, never this browser's.
  await login(page, A, '/', OWNER, { fresh: true });
  const turnedOn: string[] = [];
  await turnOnMissing(context, A, ['sale'], turnedOn);
  await openPanelInSpanish(page);

  const { device, stays } = await thisDeviceNamed(context, '');
  expect(device.agent).toBe('Chrome · Linux');
  await askedFor(page, 'base__device__rename', { id: device.id, name: 'E2E Barra' });
  await expect(card(page)).not.toContainText(device.id);
  await seenAtEachSize(page, literally('Chrome · Linux · El que estás usando · Nombre: E2E Barra'), 'device');
  await stays();

  const check = await api<{ id: string }>(context, A, 'POST', '/sale/orders', {});
  expect(check.status, JSON.stringify(check.data)).toBe(201);
  await askedFor(page, 'sale__order__void', { order_id: check.data.id });
  await expect(card(page)).not.toContainText(check.data.id);
  await seenAtEachSize(page, /0,00\s€ · \d{1,2}:\d{2}/, 'untitled-check');
  const voided = await api(context, A, 'POST', '/sale/orders/void', { order_id: check.data.id });
  expect(voided.status, JSON.stringify(voided.data)).toBe(200);

  await leave(context, turnedOn);
});
