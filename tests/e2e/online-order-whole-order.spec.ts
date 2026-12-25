// What a delivery order asks for, read whole in Orders before it is accepted or rejected: five dishes, each with a note
// for the kitchen, sent from the customer's phone, and the delivery charge last. On a desk and on a tablet, held sideways
// or upright, every line of it shows whole in the order's row, and so do who it is for and where it goes, without hovering
// or touching anything; on a phone, in the row or under it once it opens. The business is open all day today for the run, with pickup and delivery on and a zone
// of its own; the run's order, card and dish are removed after it.
// flow: ONLINE_ORDER-F15
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { type AheadRun, endAheadRun, publicCall, startAheadRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { untilStill } from './still';

const RUN = stamp();
const NAME = `e2e Carla ${RUN}`;
const POSTAL_CODE = `W${RUN.slice(-8)}`;
const ADDRESS = 'Calle de Alcalá 123, 4.º izquierda';
const LIST = 'online-order-orders';
const NOTES = [
  'Dejar en recepción, la puerta de la izquierda',
  'Sin cebolla y con la salsa aparte, por favor',
  'Bien hechas, que no queden blandas',
  'Para un niño: sin picante',
  'Llamar al timbre del segundo piso al llegar',
];
/** A desk, the QA's tablet held sideways and upright, and a low phone. */
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1180, height: 820 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

let started: AheadRun;

test.beforeAll(async ({ browser }) => {
  started = await startAheadRun(browser, RUN, 'Entero', 750, POSTAL_CODE);
});

test.afterAll(async () => {
  await endAheadRun(started, [NAME]);
});

/** Where the column `key` (headed `label`) of the order `orderId` shows at this size: its cell in the row or, if it
 *  waits under the row, its field there. */
async function onView(page: Page, orderId: string, key: string, label: string): Promise<Locator> {
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toBeVisible();
  const cell = row.locator(`[data-column=${key}]`);
  if (await cell.count()) return cell;
  const arrow = row.locator(`[data-testid=${LIST}-row-${orderId}-expand]`);
  if ((await arrow.getAttribute('aria-expanded')) !== 'true') await arrow.click();
  const child = shown(page).locator(`[id="${await arrow.getAttribute('aria-controls')}"]`);
  return child.locator('.data-table__field').filter({ has: page.locator('dt', { hasText: new RegExp(`^${label}$`) }) }).locator('dd');
}

/** The texts `box` does not paint whole: those an element inside it cuts at its own edge (with «…» or without), and
 *  those that run past the edge of `box` itself. */
function cutIn(box: Locator): Promise<string[]> {
  return box.evaluate((root) => {
    const cut: string[] = [];
    for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
      const { overflowX } = getComputedStyle(el);
      if ((overflowX === 'hidden' || overflowX === 'clip') && el.scrollWidth > el.clientWidth + 1) cut.push(el.textContent?.trim() ?? '');
    }
    const edge = root.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(root);
    if ([...range.getClientRects()].some((rect) => rect.right > edge.right + 1 || rect.left < edge.left - 1)) {
      cut.push(`past its box: ${root.textContent?.trim()}`);
    }
    return cut;
  });
}

test('ONLINE_ORDER-F15: every line of a delivery order reads whole in Orders, at every size', async () => {
  const { page, phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`)).toBeVisible();
  const lines = NOTES.map((notes, index) => ({ product_id: run.productId, quantity: index + 1, notes }));
  const delivery = { name: NAME, phone: '600 333 444', address: ADDRESS, postal_code: POSTAL_CODE, time: later };
  const sent = await publicCall<{ id: string }>(phone, 'online_order.public.send', { lines, delivery });
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  const dish = `e2e Bravas ${RUN}`;
  const said = [...NOTES.map((notes, index) => `${index + 1}× ${dish} «${notes}»`), 'Delivery €2.50'];

  await page.goto(`${A}/online_order/orders`);
  await saveSessionForTheSweep(page.context());
  for (const size of SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await untilStill(page);
    const order = await onView(page, sent.body.id, 'summary', 'Order');
    for (const line of said) await expect(order, `${label}: ${line}`).toContainText(line);
    expect(await cutIn(order), `nothing of the order cut at ${label}`).toEqual([]);
    // Who it is for and where it goes, read whole too.
    const customer = await onView(page, sent.body.id, 'customer', 'Customer');
    await expect(customer).toHaveText(`${NAME} · +34 600 333 444 · ${ADDRESS} · ${POSTAL_CODE}`);
    expect(await cutIn(customer), `nothing of the customer cut at ${label}`).toEqual([]);
    await capture(page, `ONLINE-ORDER-WHOLE-${label}`);
  }
});
