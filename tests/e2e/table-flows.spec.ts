// The flows of Tables that build the room and serve its checks, in Chrome and in three sizes (apps/table/WORKBOOK.md),
// against the real apps it works with: Sales (each table's check, its lines, charges and voids, the till's «Choose
// table») and Customers (the card of a check, its erasure). Each test sets up what it needs through the apps' own APIs
// (setup, never the check), looks at the screen and takes its screenshots `APP-TABLE-<flow>-{390,834,1440}`. TABLE-F07,
// F29 and F30 have no screen (assistant and API, as in the old module; the hourly sweep): their evidence is in
// apps/table/tests. Sessions and the reservations (TABLE-F13, F21 to F28) are table-flows.sessions-reservations.spec.ts;
// what both share, and make and delete around each file, table-helpers.ts.
import { spawnSync } from 'node:child_process';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { pick } from './inventory-helpers';
import { chargeByApi, openTillCart } from './sale-helpers';
import { capturedAtSizes, ownerPage, post, REVIEW_SIZES, rowAction, settled } from './service-helpers';
import { reservationTimes } from './table-booking';
import { coffee, flowShots, floor, guests, RUN, seat, setZoneId, sheet, SKU, tableFlowsAroundTheFile, tableNo, TAG, tile, ZONE } from './table-helpers';

// One room built by the first tests and served by the next ones: a failure stops the rest (a new worker would
// clean the room up before them).
test.describe.configure({ mode: 'serial' });

tableFlowsAroundTheFile();

/** The outbox relay as the worker runs it on every tick (`base.relay.run`), in `a`'s database, tick after
 *  tick until a pass finds nothing to do: the e2e stack's worker relays nothing, so what other specs recorded waits too. */
function relayPass(): void {
  const code = [
    'from django.utils import timezone',
    'from base import relay',
    'for _ in range(200):',
    '    done = relay.run(timezone.now())',
    '    if not (done.taken or done.delivered): break',
    'print(done)',
  ].join('\n');
  const out = spawnSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, env: process.env, encoding: 'utf8' });
  expect(out.status, `relay pass: ${out.stderr}`).toBe(0);
}

/** Closes the table's window if it is open (Escape, as a keyboard user would). */
async function closeSheet(page: Page): Promise<void> {
  if (await sheet(page).isVisible()) await page.keyboard.press('Escape');
  await expect(sheet(page)).toBeHidden();
}

async function openCheck(context: BrowserContext, number: string): Promise<string> {
  const row = await tableNo(context, number);
  expect(row.checks.length, `checks of table ${number}`).toBeGreaterThan(0);
  return row.checks[0].order_id!;
}

async function addCoffee(context: BrowserContext, orderId: string): Promise<string> {
  const added = await api<{ lines: { id: string; sku: string }[] }>(context, A, 'POST', '/sale/orders/add_line', { order_id: orderId, product_id: coffee.id, quantity: '1' });
  expect(added.status, JSON.stringify(added.data)).toBe(200);
  return added.data.lines.filter((line) => line.sku === SKU).at(-1)!.id;
}

test('TABLE-F01, F06: the zones of the room in Zones (add, rename, delete an empty one)', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/zones');
  try {
    const view = shown(page);
    await view.locator('[data-testid=table-zones-add]').click();
    const form = page.locator('ion-modal[data-testid=table-zone-form]');
    const next = psql('select coalesce(max(sort_order) + 1, 0) from table_zone where not is_deleted');
    await expect(form.locator('[data-testid=table-zone-form-sort_order] input')).toHaveValue(next);
    await form.locator('[data-testid=table-zone-form-name] input').fill(ZONE);
    await form.locator('[data-testid=table-zone-form-submit]').click();
    await expect(form).toBeHidden();
    await view.locator('[data-testid=table-zones-search] input').fill(RUN);
    await expect(view.locator('[data-testid=table-zones-row]', { hasText: ZONE })).toContainText('0 / 0');
    setZoneId(psql(`select id from table_zone where name = '${ZONE}'`));
    expect(psql(`select sort_order from table_zone where name = '${ZONE}'`)).toBe(next);
    await flowShots(page, ['TABLE-F01'], async () => {
      await expect(view.locator('[data-testid=table-zones-row]', { hasText: ZONE })).toBeVisible();
    });

    // A second zone renamed and deleted (empty: «Delete zone» is on).
    const spare = await post<{ id: string }>(context, '/table/zones', { name: `${TAG} Spare` });
    await expect(view.locator('[data-testid=table-zones-row]', { hasText: `${TAG} Spare` })).toBeVisible();
    await rowAction(page, 'table-zones', spare.id, 'edit');
    await form.locator('[data-testid=table-zone-form-name] input').fill(`${TAG} Terrace`);
    await form.locator('[data-testid=table-zone-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(view.locator('[data-testid=table-zones-row]', { hasText: `${TAG} Terrace` })).toBeVisible();
    await rowAction(page, 'table-zones', spare.id, 'delete');
    const removal = page.locator('ion-modal[data-testid=table-zones-delete]');
    await expect(removal).toContainText('The zone leaves the plan and the lists.');
    await flowShots(page, ['TABLE-F06'], async () => {
      await expect(removal.locator('[data-testid=table-zones-delete-submit]')).toBeEnabled();
    });
    await removal.locator('[data-testid=table-zones-delete-submit]').click();
    await expect(removal).toBeHidden();
    await expect(view.locator('[data-testid=table-zones-row]', { hasText: `${TAG} Terrace` })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('TABLE-F02, F03, F04, F05: tables on the plan (add, drag, edit, delete, block) and in Tables', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page, 'edit');
    const add = page.locator('ion-modal[data-testid=table-add]');
    for (const number of ['', '2', '3']) {
      await shown(page).locator('[data-testid=table-floor-add]').click();
      if (number) await add.locator('[data-testid=table-add-table-number] input').fill(number);
      await add.locator('[data-testid=table-add-table-submit]').click();
      await expect(add).toBeHidden();
    }
    // A number the zone already has is refused under it, and the reason goes as soon as it is corrected.
    const number = add.locator('[data-testid=table-add-table-number]');
    await shown(page).locator('[data-testid=table-floor-add]').click();
    await number.locator('input').fill('2');
    await add.locator('[data-testid=table-add-table-submit]').click();
    await expect(number).toContainText('There is already a table with that number in this zone.');
    await capturedAtSizes(page, 'TABLE-F02-number-refused', REVIEW_SIZES, () => expect(number).toHaveClass(/ion-invalid/));
    await number.locator('input').fill('');
    await expect(number).not.toHaveClass(/ion-invalid/);
    await add.locator('[data-testid=table-add-close]').last().click();
    await expect(add).toBeHidden();
    const one = await tableNo(context, '1');
    const two = await tableNo(context, '2');
    await expect(tile(page, one.id)).toContainText('4 pax');
    await flowShots(page, ['TABLE-F02'], async () => {
      await expect(tile(page, two.id)).toBeVisible();
    });

    // TABLE-F03: a drag saves the place at once and it stays after a reload.
    const box = await tile(page, one.id).boundingBox();
    if (!box) throw new Error('table 1 has no box');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 160, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await tableNo(context, '1')).position_y).toBeGreaterThan(one.position_y + 50);
    const moved = await tableNo(context, '1');
    await page.reload();
    await floor(page, 'edit');
    await expect(tile(page, one.id)).toHaveAttribute('data-y', String(moved.position_y));
    await flowShots(page, ['TABLE-F03'], async () => {
      await expect(tile(page, one.id)).toBeVisible();
    });

    // TABLE-F04: «Edit table» (round, for six), then table 3 deleted after asking.
    await tile(page, one.id).click();
    const form = page.locator('ion-modal[data-testid=table-form]');
    await form.locator('[data-testid=table-form-capacity] input').fill('6');
    await pick(page, form.locator('[data-testid=table-form-shape]'), 'Round');
    await flowShots(page, ['TABLE-F04'], async () => {
      await expect(form.locator('[data-testid=table-form-submit]')).toBeEnabled();
    });
    await form.locator('[data-testid=table-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(tile(page, one.id)).toHaveClass(/table-tile--round/);
    await expect(tile(page, one.id)).toContainText('6 pax');
    const three = await tableNo(context, '3');
    await tile(page, three.id).click();
    await form.locator('[data-testid=table-form-delete]').click();
    await page.locator('ion-modal[data-testid=table-form-delete-confirm] [data-testid=table-form-delete-confirm-submit]').click();
    await expect(tile(page, three.id)).toHaveCount(0);

    // TABLE-F05: table 2 blocked: grey on the plan and not seated; then back in service.
    await tile(page, two.id).click();
    await pick(page, form.locator('[data-testid=table-form-status]'), 'Blocked');
    await form.locator('[data-testid=table-form-submit]').click();
    await expect(form).toBeHidden();
    await floor(page, 'service');
    await expect(tile(page, two.id)).toContainText('Blocked');
    await tile(page, two.id).click();
    await expect(sheet(page).locator('[data-testid=table-sheet-blocked]')).toBeVisible();
    await flowShots(page, ['TABLE-F05'], async () => {
      await expect(sheet(page).locator('[data-testid=table-sheet-blocked]')).toBeVisible();
    });
    await sheet(page).locator('[data-testid=table-sheet-done]').click();
    await post(context, '/table/tables/update', { id: two.id, blocked: false }, 200);
    await expect(tile(page, two.id)).toContainText('Available');

    // The other door of TABLE-F02: the list of Tables.
    await page.goto(`${A}/table/tables`);
    // Tables 1 and 2, by their ids: on a phone their zone waits under the row.
    const rows = shown(page).locator(`[data-testid=table-tables-row]:is([data-id="${one.id}"], [data-id="${two.id}"])`);
    await expect(rows).toHaveCount(2);
    await expect(shown(page).locator('[data-testid=table-tables-row]', { hasText: ZONE })).toHaveCount(2);
    await flowShots(page, ['TABLE-F02-list'], async () => {
      await expect(rows).toHaveCount(2);
      await expect(rows.first()).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('TABLE-F08: the room settings (guests on seating, amber and red)', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/settings');
  try {
    const view = shown(page);
    const amber = view.locator('[data-testid=table-settings-timer_warning_minutes] input');
    const red = view.locator('[data-testid=table-settings-timer_critical_minutes] input');
    await amber.fill('50');
    await red.fill('40');
    await view.locator('[data-testid=table-settings-save]').click();
    await expect(view.locator('[data-testid=table-settings]')).toContainText('The red warning cannot come before the amber one.');
    await red.fill('80');
    await afterADoubleTap(page);
    await view.locator('[data-testid=table-settings-save]').click();
    await expect(view.locator('[data-testid=table-settings-saved]')).toBeVisible();
    const saved = await api<{ timer_warning_minutes: number; timer_critical_minutes: number }>(context, A, 'GET', '/table/settings');
    expect([saved.data.timer_warning_minutes, saved.data.timer_critical_minutes]).toEqual([50, 80]);
    await flowShots(page, ['TABLE-F08'], async () => {
      await expect(view.locator('[data-testid=table-settings-save]')).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('TABLE-F09, F10, F32, F14, F11: seat a party with its customer, correct the guests, go to charge', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    const ana = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `${TAG} Ana`, phone: `6${RUN.slice(-8).replace(/\D/g, '1').padStart(8, '1')}` });
    await floor(page);
    const one = await tableNo(context, '1');
    const two = await tableNo(context, '2');
    await flowShots(page, ['TABLE-F09'], async () => {
      await expect(tile(page, two.id)).toContainText('Available');
    });

    // TABLE-F10 with TABLE-F32: the guests prompt starts from the capacity; the customer goes on the check.
    await tile(page, one.id).click();
    await expect(guests(page).locator('[data-testid=table-guests-value]')).toContainText('6');
    await sheet(page).locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal]');
    await search.locator('[data-testid=customer-picker-search] input').fill(ana.name);
    await search.locator(`[data-testid=customer-picker-result-${ana.id}]`).click();
    await expect(search).toBeHidden();
    await flowShots(page, ['TABLE-F10'], async () => {
      await expect(guests(page)).toBeVisible();
    });
    await page.locator('[data-testid=table-guests-quick-3]').click();
    await expect(sheet(page)).toBeHidden();
    await expect(tile(page, one.id)).toHaveText(/0:00[\s\S]*3\/6 pax/);
    const seated = await tableNo(context, '1');
    expect(seated.checks.map((check) => check.customer_name)).toEqual([ana.name]);
    const check = await api<{ label: string; status: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${seated.checks[0].order_id}`);
    expect([check.data.label, check.data.status]).toEqual(['Table 1', 'open']);
    // A long press on an occupied table (a right click here) opens its window with its actions.
    await tile(page, one.id).click({ button: 'right' });
    await expect(sheet(page)).toContainText(ana.name);
    await flowShots(page, ['TABLE-F32'], async () => {
      await expect(sheet(page).locator('[data-testid=table-sheet-summary]')).toBeVisible();
    });

    // TABLE-F14: the guests corrected.
    await sheet(page).locator('[data-testid=table-sheet-action-guests]').click();
    await expect(guests(page).locator('[data-testid=table-guests-value]')).toContainText('3');
    await page.locator('[data-testid=table-guests-more]').click();
    await page.locator('[data-testid=table-guests-confirm]').click();
    await expect(tile(page, one.id)).toContainText('4/6 pax');
    // Each size opens the window afresh: a new size may relay the page out under an open window.
    await flowShots(page, ['TABLE-F14'], async () => {
      await closeSheet(page);
      await tile(page, one.id).click({ button: 'right' });
      await sheet(page).locator('[data-testid=table-sheet-action-guests]').click();
      await expect(guests(page).locator('[data-testid=table-guests-value]')).toContainText('4');
    });
    await closeSheet(page);

    // TABLE-F11: a tap on the occupied table opens the till with its check on screen, with no window on the way.
    await tile(page, one.id).click();
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue('Table 1');
    await expect(sheet(page)).toBeHidden();
    await flowShots(page, ['TABLE-F11'], async () => {
      await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue('Table 1');
    });
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toContainText(ana.name);

    // TABLE-F32: back on the plan, the next free table starts its check without her.
    await page.goBack();
    await page.waitForURL(/\/table\/floor-plan$/);
    await floor(page);
    await seat(page, two.id, 2);
    await tile(page, two.id).click();
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue('Table 2');
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toHaveCount(0);
    const next = (await tableNo(context, '2')).checks;
    expect(next.map((row) => row.customer_name)).toEqual([null]);
    await post(context, '/table/sessions/close', { id: next[0].id, order_id: next[0].order_id }, 200);
  } finally {
    await context.close();
  }
});

test('TABLE-F12: the till brings its open check to a table («Choose table»)', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    const two = await tableNo(context, '2');
    const order = await post<{ id: string }>(context, '/sale/orders', { label: '' });
    await addCoffee(context, order.id);
    await page.goto(`${A}/sale/pos?order=${order.id}`);
    const till = shown(page);
    await expect(till.locator('[data-testid^=pos-line-]').filter({ hasText: coffee.name }).first()).toBeVisible();
    // The check has its window on a wide screen and in the cart's drawer on a phone: the one on screen counts.
    const picker = page.locator('ion-modal[data-testid=pos-table]').filter({ visible: true });
    const option = picker.locator(`[data-testid=pos-table-tile-${two.id}]`);
    const choose = async () => {
      if (await picker.isVisible()) await page.keyboard.press('Escape');
      await expect(picker).toBeHidden();
      // On a phone the check lives behind the cart's button; the till lays itself out for a new size a frame late.
      await openTillCart(page);
      // The sheet slides in after its tables render: wait for Ionic to say it presented (its animation over).
      const presented = page.evaluate(
        () =>
          new Promise<void>((resolve, reject) => {
            document.addEventListener('ionModalDidPresent', () => resolve(), { once: true });
            setTimeout(() => reject(new Error('«Choose table» did not present within 10 s')), 10_000);
          }),
      );
      await till.locator('[data-testid=pos-table-trigger]').filter({ visible: true }).click();
      await presented;
      // With other zones with tables, the sheet opens on the first one: the run's table is under its zone's tab.
      await expect(picker.locator('[data-testid^=pos-table-tile-]').first()).toBeVisible();
      const zones = picker.locator('[data-testid=pos-table-zones]');
      if (await zones.isVisible()) await zones.locator(`[data-testid=pos-table-zone-${two.zone_id}]`).click();
      await expect(option).toContainText('Available');
      // The shot shows the sheet in place, not on its way up: read now, not retried, its table lies inside the window.
      const inside = await option.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight;
      });
      expect(inside, '«Choose table» has presented: its table lies inside the window').toBe(true);
    };
    // Each size opens «Choose table» afresh: a new size may relay the page out under an open window.
    await flowShots(page, ['TABLE-F12'], choose);
    await choose();
    await option.click();
    await expect(picker).toBeHidden();
    await expect(till.locator('[data-testid=pos-table-chip]').filter({ visible: true })).toHaveText('Table 2');
    const brought = await tableNo(context, '2');
    expect(brought.checks.map((row) => row.order_id)).toEqual([order.id]);
  } finally {
    await context.close();
  }
});

test('TABLE-F15, F16, F17: transfer a check, merge two tables and split a check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page);
    const one = await tableNo(context, '1');
    const two = await tableNo(context, '2');
    const orderOne = one.checks[0].order_id!;
    const orderTwo = two.checks[0].order_id!;
    await addCoffee(context, orderOne);

    // TABLE-F16: table 2 (the till's check) merged into table 1: one check of Sales with both lines.
    await tile(page, two.id).click({ button: 'right' });
    await sheet(page).locator('[data-testid=table-sheet-action-merge]').click();
    await expect(shown(page).locator('[data-testid=table-floor-pick]')).toContainText('Merge 2 with…');
    await flowShots(page, ['TABLE-F16'], async () => {
      await expect(shown(page).locator('[data-testid=table-floor-pick]')).toBeVisible();
    });
    await tile(page, one.id).click();
    await expect(tile(page, two.id)).toContainText('Available');
    const merged = await api<{ lines: { id: string }[] }>(context, A, 'GET', `/sale/orders/detail?order_id=${orderOne}`);
    expect(merged.data.lines).toHaveLength(2);
    const absorbed = await api<{ status: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${orderTwo}`);
    expect(absorbed.data.status).toBe('voided');

    // TABLE-F15: table 1's check moves to table 2, with its guests and its title.
    await tile(page, one.id).click({ button: 'right' });
    await sheet(page).locator('[data-testid=table-sheet-action-transfer]').click();
    await expect(shown(page).locator('[data-testid=table-floor-pick]')).toContainText('Transfer 1 to…');
    await flowShots(page, ['TABLE-F15'], async () => {
      await expect(shown(page).locator('[data-testid=table-floor-pick]')).toBeVisible();
    });
    await tile(page, two.id).click();
    await expect(tile(page, two.id)).toContainText('Occupied');
    await expect(tile(page, one.id)).toContainText('Available');
    const moved = await tableNo(context, '2');
    expect(moved.checks.map((row) => row.order_id)).toEqual([orderOne]);
    const titled = await api<{ label: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${orderOne}`);
    expect(titled.data.label).toBe('Table 2');

    // TABLE-F17: one line goes to a second check at the same table.
    const [firstLine] = merged.data.lines;
    await tile(page, two.id).click({ button: 'right' });
    await expect(sheet(page)).toBeVisible();
    await settled(page);
    await sheet(page).locator('[data-testid=table-sheet-action-split]').click();
    const mark = sheet(page).locator(`[data-testid=table-sheet-split-line-${firstLine.id}]`);
    await mark.click();
    await expect(mark).toHaveClass(/checkbox-checked/);
    await flowShots(page, ['TABLE-F17'], async () => {
      await expect(mark).toHaveClass(/checkbox-checked/);
    });
    await sheet(page).locator('[data-testid=table-sheet-split-confirm]').click();
    await expect.poll(async () => (await tableNo(context, '2')).checks.length).toBe(2);
    // The line marked went to the new check; the other stayed.
    const halves = (await tableNo(context, '2')).checks;
    const linesOf = async (orderId: string | null) =>
      (await api<{ lines: { id: string }[] }>(context, A, 'GET', `/sale/orders/detail?order_id=${orderId}`)).data.lines.map((line) => line.id);
    const split = await Promise.all(halves.map((half) => linesOf(half.order_id)));
    expect(split.map((lines) => lines.length).sort()).toEqual([1, 1]);
    // With two checks the window asks which one, its buttons apart instead of touching each other (hub#4955).
    await closeSheet(page);
    await tile(page, two.id).click({ button: 'right' });
    await settled(page);
    const checks = sheet(page).locator('[data-testid^=table-sheet-check-]');
    await expect(checks).toHaveCount(2);
    const gap = (one: Element) => one.nextElementSibling!.getBoundingClientRect().top - one.getBoundingClientRect().bottom;
    expect(await checks.first().evaluate(gap)).toBeGreaterThanOrEqual(8);
    await flowShots(page, ['TABLE-F17-WHICH-CHECK'], () => expect(checks).toHaveCount(2));
  } finally {
    await context.close();
  }
});

test('TABLE-F18, F19, F20: Sales charges, voids and deletes the checks of the tables', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page);
    const two = await tableNo(context, '2');
    const [first, second] = two.checks;

    // TABLE-F18: one half charged, the table stays occupied; the other half charged, it frees by itself.
    const sale = await chargeByApi(context, { order_id: first.order_id, payments: [{ method: 'card' }] });
    await expect.poll(async () => (await tableNo(context, '2')).checks.length).toBe(1);
    await expect(tile(page, two.id)).toContainText('Occupied');
    await chargeByApi(context, { order_id: second.order_id, payments: [{ method: 'card' }] });
    await expect(tile(page, two.id)).toContainText('Available', { timeout: 15_000 });
    await flowShots(page, ['TABLE-F18'], async () => {
      await expect(tile(page, two.id)).toContainText('Available');
    });

    // TABLE-F19: the charge voided in Sales no longer counts in «Charged».
    await page.goto(`${A}/table/sessions`);
    const sessions = shown(page);
    await sessions.locator('[data-testid=table-sessions-segment-closed]').click();
    const charged = sessions.locator('[data-testid=table-sessions-row]', { hasText: '€1.50' });
    await expect(charged.first()).toBeVisible();
    const voided = await api(context, A, 'POST', '/sale/sales/void', { sale_id: sale.id, reason: `${TAG} wrong table` });
    expect(voided.status, JSON.stringify(voided.data)).toBe(200);
    await expect(charged).toHaveCount(1, { timeout: 15_000 });
    await flowShots(page, ['TABLE-F19'], async () => {
      await expect(sessions.locator('[data-testid=table-sessions-row]').first()).toBeVisible();
    });

    // TABLE-F20: a table's open check deleted in Sales frees the table.
    await floor(page);
    const one = await tableNo(context, '1');
    await seat(page, one.id, 2);
    const orderId = await openCheck(context, '1');
    await addCoffee(context, orderId);
    const removed = await api(context, A, 'POST', '/sale/orders/void', { order_id: orderId });
    expect(removed.status, JSON.stringify(removed.data)).toBe(200);
    await expect(tile(page, one.id)).toContainText('Available', { timeout: 15_000 });
    await flowShots(page, ['TABLE-F20'], async () => {
      await expect(tile(page, one.id)).toContainText('Available');
    });
  } finally {
    await context.close();
  }
});

test('TABLE-F31: a customer whose data is erased leaves the plan without her name', async ({ browser }) => {
  const { soon } = await reservationTimes();
  const { context, page } = await ownerPage(browser, '/table/floor-plan');
  try {
    await floor(page);
    const one = await tableNo(context, '1');
    const card = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `${TAG} Sara`, phone: `6${RUN.slice(-8).replace(/\D/g, '5').padStart(8, '5')}` });
    const made = await post<{ id: string }>(context, '/reservation/reservations', {
      customer_id: card.id,
      date: soon.date,
      time: soon.time,
      party_size: 2,
      table_id: one.id,
    });
    await post(context, '/reservation/reservations/confirm', { id: made.id }, 200);
    await expect(tile(page, one.id)).toContainText(card.name);
    await post(context, '/customer/customers/erase', { id: card.id, reason: `${TAG} asked for it` }, 200);
    relayPass();
    await expect(tile(page, one.id)).toContainText('Deleted customer', { timeout: 15_000 });
    await expect(tile(page, one.id)).not.toContainText(card.name);
    await expect(tile(page, one.id)).toContainText('Reserved');
    expect((await tableNo(context, '1')).hold).toMatchObject({ label: '', erased: true });
    await flowShots(page, ['TABLE-F31'], async () => {
      await expect(tile(page, one.id)).toContainText('Deleted customer');
    });
    await post(context, '/reservation/reservations/cancel', { id: made.id }, 200);
  } finally {
    await context.close();
  }
});
