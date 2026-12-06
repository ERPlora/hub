// flow: assistant-card (BASE-F97 SALE-F27)
// A check a voucher pays whole is charged 0,00 € with no tender, as the charge sheet does: the card of the charge says
// its total and no payment method, though the assistant names cash (it said «Pagos: Efectivo»). Cancelled: nothing is
// charged, and the check, the voucher and the customer are deleted after it.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { askedFor, seenUnder } from './assistant-card-helpers';
import { card, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { cleanUp as cleanCustomers, createCard, e2eName } from './customer-helpers';
import { panelSpec } from './provider-helpers';
import { cleanUp as cleanServices, named, post } from './service-helpers';

panelSpec();

const seenAtEachSize = seenUnder('FIX-HUB-2654-CARD-VOUCHER-CHARGE');

test.afterAll(() => {
  cleanServices();
  cleanCustomers();
});

test('BASE-F97 SALE-F27 — in Spanish the card of a check a voucher pays whole says 0,00 € and no payment method', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['customer', 'tax', 'sale', 'service']);
  await openPanelInSpanish(page);
  const haircut = await post<{ id: string }>(context, '/service/services', { name: named('Corte'), price: 2500, tax_category_key: 'service.generic' });
  const lucia = await createCard(context, { name: e2eName('Lucía') });
  const voucher = await post<{ id: string }>(context, '/service/packages', { name: named('Bono'), max_uses: 2, items: [{ service_id: haircut.id }] });
  const grant = await post<{ id: string }>(context, '/service/grants', { package_id: voucher.id, customer_id: lucia.id, amount: 9000 });
  const check = await post<{ id: string; lines: { id: string }[] }>(context, '/sale/orders', { service_lines: [{ service_id: haircut.id }] });
  await post(context, '/sale/orders/apply_voucher', { order_id: check.id, line_id: check.lines[0].id, grant_id: grant.id }, 200);

  const charge = { idempotency_key: `e2e-voucher-${Date.now().toString(36)}`, order_id: check.id, customer_id: lucia.id, payments: [{ method: 'Efectivo' }] };
  await askedFor(page, 'sale__sale__complete', charge);
  await expect(card(page)).not.toContainText('Pagos');
  await seenAtEachSize(page, /Total: 0,00\s€\s*Cliente: e2e\.Lucía/, 'voucher-pays-all');

  const voided = await api(context, A, 'POST', '/sale/orders/void', { order_id: check.id });
  expect(voided.status, JSON.stringify(voided.data)).toBe(200);
  await leave(context, turnedOn);
});
