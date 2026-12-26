// flow: CUSTOMER-F22
// A sale of 17,50 € refunded in three parts: each «Devolución de compra» in the card's «Actividad» says how much came
// back next to its reason, in Spanish, at the three sizes, as «Compra registrada» says its amount (hub#4687).
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp, createCard, e2eName, spanishMobile } from './customer-helpers';
import { signedInSpanish } from './login';
import { horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';

test.afterAll(() => cleanUp());

const REFUNDS = [
  { cents: 950, reason: 'Estaba frío', reads: '9,50 € · Estaba frío' },
  { cents: 300, reason: 'Faltaba una bebida', reads: '3,00 € · Faltaba una bebida' },
  { cents: 500, reason: 'Se devolvió el postre', reads: '5,00 € · Se devolvió el postre' },
] as const;

/** The sale and its refunds, written as the sale app's notices leave them on the card (the e2e stack's worker does not
 *  relay them): the purchase, a refund line each and their «Activity» entries, the newest first. */
function refundedSale(cardId: string): void {
  const sale = crypto.randomUUID();
  const later = (i: number) => `now() - interval '${REFUNDS.length - i} minutes'`;
  psql(
    `insert into customer_purchase (id, customer_id, sale_id, refund_id, amount, currency, status, recorded_at, void_reason) values ` +
      [
        `(gen_random_uuid(), '${cardId}', '${sale}', null, 1750, 'EUR', 'confirmed', now() - interval '1 hour', '')`,
        ...REFUNDS.map((r, i) => `(gen_random_uuid(), '${cardId}', '${sale}', gen_random_uuid(), -${r.cents}, 'EUR', 'refunded', ${later(i)}, '${r.reason}')`),
      ].join(', '),
  );
  psql(
    `insert into customer_activity (id, customer_id, kind, title, text, data, related_id, related_type, actor, created_at) values ` +
      [
        `(gen_random_uuid(), '${cardId}', 'purchase_recorded', '', '', json_build_object('amount', 1750, 'currency', 'EUR'), '${sale}', 'sale', 'system', now() - interval '1 hour')`,
        ...REFUNDS.map(
          (r, i) =>
            `(gen_random_uuid(), '${cardId}', 'purchase_refunded', '', '${r.reason}', json_build_object('amount', ${r.cents}, 'currency', 'EUR'), gen_random_uuid()::text, 'refund', 'system', ${later(i)})`,
        ),
      ].join(', '),
  );
}

test('CUSTOMER-F22: each refund in the card\'s «Actividad» says how much came back and why, at the three sizes', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/customer/customers');
  try {
    const card = await createCard(context, { name: e2eName('Refunds'), phone: spanishMobile() });
    refundedSale(card.id);
    await page.goto(`/customer/customers/${card.id}`);
    const entries = shown(page).locator('[data-testid=customer-activity-item]');
    const texts = entries.locator('.customer-activity__text');
    await expect(texts).toHaveText([...REFUNDS.map((r) => r.reads).reverse(), '17,50 €']);
    await expect(entries.filter({ hasText: 'Devolución de compra' })).toHaveCount(REFUNDS.length);

    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await scrolledTo(shown(page).locator('[data-testid=customer-activity]'));
      await expect.poll(() => horizontalOverflow(page), { message: `no sideways scroll at ${size.width}` }).toBe(0);
      await capture(page, `customer-refund-activity-${size.width}x${size.height}`);
    }
  } finally {
    await context.close();
  }
});
