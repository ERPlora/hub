// flow: TIP-F06 — «Ajustar» and «Anular» on the tip of a sale open their window with the sale's number in its title, and
// in Spanish, drawn in Roboto as an Android tablet draws it, at a phone, a tablet and a desk, the number reads on one
// line and every text of the window reads whole. At a desk the window, 420 px wide, read «Ajustar la propina de
// 20261231-» with «0005» alone below: the browser breaks a line after a hyphen, and each run of digits alone was whole
// for the walk's measure. A screenshot at each size. Nothing is saved, and what this file makes is deleted after it.
import { expect, type Locator, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { cleanInventory, createProduct } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { psql } from './psql';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { ownerPage, post, rowAction, VIEWPORTS } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { inRoboto } from './one-font';
import { type CutText, cutTexts } from './text-cut';
import { WINDOW } from './text-fits-windows';

const RUN = stamp();
const turnedOn: string[] = [];
let tipId = '';

/** How many lines the sale's number in `title` takes, by the rect of each of its characters. */
function linesOfTheNumber(title: Locator): Promise<number> {
  return title.evaluate((element) => {
    const tops = new Set<number>();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node as Text;
      const found = /\d{8}-\d{4}/.exec(text.data);
      for (let at = found?.index ?? 0; found && at < found.index + found[0].length; at++) {
        const range = document.createRange();
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        tops.add(Math.round(range.getClientRects()[0]?.top ?? 0));
      }
    }
    return tops.size;
  });
}

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  // A card tip: without the drawer on, no session has to be open for its sale.
  await drawerOff(context);
  const product = await createProduct(context, { name: `E2E Tip title ${RUN}`, sku: `E2E-TIPT-${RUN}`, price: 2000 });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }] });
  tipId = (await post<{ id: string }>(context, '/tip/tips', { sale_id: sale.id, method: 'card', amount: 300 })).id;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (tipId) psql(`delete from tip_tip where id = '${tipId}'`);
  cleanSales();
  cleanInventory();
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

for (const action of ['adjust', 'void'] as const) {
  test(`TIP-F06: the window that ${action}s the tip of a sale reads the sale's number whole in its title, at the three sizes`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, VIEWPORTS.desktop, '/tip/tips');
    try {
      await rowAction(page, 'tip-list', tipId, action);
      const window = page.locator(`${WINDOW}[data-testid=tip-${action}]`);
      const title = window.locator('.ep-form-modal__title');
      await expect(title).toHaveText(/ \d{8}-\d{4}$/);
      expect(await inRoboto(page), 'the window drawn in Roboto').toBe(true);
      const seen: Record<string, { numberLines: number; cuts: CutText[] }> = {};
      for (const size of THREE_SIZES) {
        const label = `${size.width}x${size.height}`;
        await page.setViewportSize(size);
        await settled(page);
        seen[label] = { numberLines: await linesOfTheNumber(title), cuts: await cutTexts(page, '', WINDOW) };
        await capture(page, `tip-${action}-title-es-${label}`);
      }
      const whole = { numberLines: 1, cuts: [] };
      expect(seen).toEqual({ '375x667': whole, '820x1180': whole, '1440x900': whole });
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}
