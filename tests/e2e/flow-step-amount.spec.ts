// The amount a step leaves, said as money in «Waiting for your answer» (hub#498): Automations knew an amount only by
// its words («in cents»), so a question asked «1250». Now it reads the mark of the step's schema (`"money": true`) and
// says the amount in the currency the step answers («€12.50»), as the assistant's card does.
// hub#926: the cash and ticket limits a charge preview leaves were said as «100000»; now as money in the euros the law
// writes them in, which the preview says beside them (`limits_currency`), and its total in the business's currency.
// hub#941: an amount a step leaves inside another datum — the total of the sale a step finds (`sale.total`) — was said
// as «2500»; now as money in the currency that same datum answers.
// Everything created here is named «E2E FlowAmount …» and removed before and after.
// flow: FLOW-F28 FLOW-F11
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { askingFlow, findAChargedSale, onAutomations, questionSays } from './flow-helpers';
import { createProduct } from './inventory-helpers';
import { VIEWPORTS } from './schedule-helpers';

const KEY = 'FLOW-F28-step-amount';
const TAG = 'E2E FlowAmount';
const PREVIEW = 'sale.checkout.preview';
const FIND = 'sale.sale.by_idempotency_key';
const KEY_PREFIX = 'e2e-flowamount';

/** Deletes what the spec created. */
function cleanUp(): void {
  const flows = `select id from flow_flow where name like '${TAG}%'`;
  const checks = `select id from sale_order where label like '${TAG}%'`;
  psql(
    [
      `delete from flow_question where flow_id in (${flows})`,
      `delete from flow_flowrun where flow_id in (${flows})`,
      `delete from flow_flow where id in (${flows})`,
      `delete from sale_orderline where order_id in (${checks})`,
      `delete from sale_order where id in (${checks})`,
      `delete from inventory_product where name like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

/** Runs the manual automation `name` with `steps` (granted `grants`) until it asks, checks on Automations that its
 *  question says `said`, captures it as `shot` and answers no, which takes its card away. */
async function askedSaying(
  stage: { context: BrowserContext; page: Page; name: string },
  steps: unknown[],
  grants: string[],
  said: string,
  shot: string,
): Promise<void> {
  const { context, page, name } = stage;
  await askingFlow(context, name, steps, grants);

  await questionSays({ context, page, name }, said, shot);
}

for (const viewport of VIEWPORTS) {
  test(`FLOW-F28 the legal limits of a charge preview are said in euros in its question, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    await onAutomations(browser, viewport, TAG, async ({ context, page, name }) => {
      const sku = `E2E-FLOWAMOUNT-${viewport.label}-${Date.now().toString(36).toUpperCase()}`;
      await createProduct(context, { name, sku, price: 1250 });
      const check = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: name, lines: [{ product: sku }] });
      expect(check.status, JSON.stringify(check.data)).toBe(201);
      const steps = [
        { id: 's1', kind: 'query', operation: PREVIEW, params: { order_id: check.data.id } },
        { id: 's2', kind: 'ask', title: 'No cash from {{steps.s1.cash_limit}}, ticket up to {{steps.s1.ticket_limit}}: {{steps.s1.total}}?' },
      ];
      // Before: «No cash from 100000, ticket up to 300000: €12.50?».
      const said = 'No cash from €1,000.00, ticket up to €3,000.00: €12.50?';
      await askedSaying({ context, page, name }, steps, [PREVIEW], said, `${KEY}-limits-${viewport.label}`);
    });
  });
}

for (const viewport of VIEWPORTS) {
  test(`FLOW-F28 the amounts inside the sale a step finds are said as money in its question, at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(120_000);
    await onAutomations(browser, viewport, TAG, async ({ context, page, name }) => {
      const steps = [
        await findAChargedSale(context, `${KEY_PREFIX}-${viewport.label}`),
        { id: 's2', kind: 'ask', title: '{{steps.s1.sale.total}} / {{steps.s1.sale.refundable_total}}?' },
      ];
      // Before: «2500 / 2500?».
      await askedSaying({ context, page, name }, steps, [FIND], '€25.00 / €25.00?', `${KEY}-inside-${viewport.label}`);
    });
  });
}
