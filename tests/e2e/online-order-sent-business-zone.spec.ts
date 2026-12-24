// The table's page on a customer's phone set to another clock (hub#4296): the phone scans its table's QR, sends an order
// and «Your orders» says when it was sent on the business's clock, never the phone's, on a phone, a tablet and a desktop.
// The page has no session: the business's zone comes with the page from the public door, and the page never opens the
// session's live channel to ask for it. What it should say is written by the page's own Intl with the business's zone,
// so the browser's spaces and words are the ones compared.
// flow: ONLINE_ORDER-F06
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { addDishAndOpenTheOrder, endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { A } from './stack';

/** Thirteen hours ahead of Madrid: every hour, and most days, differ from the business's. */
const DEVICE = 'Pacific/Kiritimati';
const RUN = stamp();
const SKU = `E2E-ZONE-${RUN}`;

let started: PhoneRun;
let zone = '';

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Hora ${RUN}`, { name: `e2e Tortilla ${RUN}`, sku: SKU, price: 650 });
  zone = (await api<{ timezone: string }>(started.owner, A, 'GET', '/business')).data.timezone;
  expect(zone).not.toBe('');
});

test.afterAll(() => endPhoneRun(started));

/** `iso` as the page writes it in its own language, on the business's clock and on the phone's. */
async function bothClocks(page: Page, iso: string): Promise<{ business: string; device: string }> {
  return page.evaluate(
    ([at, timeZone]) => {
      const lang = document.documentElement.lang || 'en';
      const written = { dateStyle: 'medium', timeStyle: 'short' } as const;
      return {
        business: new Intl.DateTimeFormat(lang, { ...written, timeZone }).format(new Date(at)),
        device: new Intl.DateTimeFormat(lang, written).format(new Date(at)),
      };
    },
    [iso, zone] as const,
  );
}

for (const size of THREE_SIZES) {
  test(`at ${size.width}: «Your orders» says when it was sent on the business's clock, asking the session for nothing`, async ({ browser }) => {
    const tableId = await runTable(started, `${RUN}${size.width}`);
    const code = await newTableCode(started.owner, tableId);
    const context = await browser.newContext({ baseURL: A, viewport: size, timezoneId: DEVICE });
    const phone = await context.newPage();
    const live: string[] = [];
    phone.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/api/live')) live.push(request.url());
    });
    try {
      await phone.goto(`${A}/p/a/order/${code}`);
      const order = await addDishAndOpenTheOrder(phone, started.run.productId);
      await order.locator('[data-testid=oo-order-sheet-submit]').click();
      const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
      await expect(sent).toHaveAttribute('data-status', 'pending');

      const seconds = Number(psql(`select extract(epoch from created_at) from online_order_order where table_id = '${tableId}'`));
      expect(seconds).toBeGreaterThan(0);
      const when = await bothClocks(phone, new Date(seconds * 1000).toISOString());
      expect(when.business).not.toBe(when.device);
      await expect(sent).toContainText(when.business);
      await expect(sent).not.toContainText(when.device);
      expect(live).toEqual([]);
      await capture(phone, `online-order-sent-business-zone-${size.width}x${size.height}`);
    } finally {
      await context.close();
    }
  });
}
