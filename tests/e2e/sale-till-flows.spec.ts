// flow: SALE-F03, SALE-F09, SALE-F10, SALE-F14, SALE-F15, SALE-F16, SALE-F17, SALE-F18, SALE-F21 — the till's
// everyday actions in Chrome, against the real Inventory, Taxes and Staff, no mocks: an open-price line by its
// section and fruit sold by weight; a line discounted, another on the house, a third sold by someone of the team
// and the guest check that shows them; a check charged part by card and part in cash; a check parked and taken
// back from «Open checks», and another deleted there. Each screen in 390×844, 834×1194 and 1440×900. What a run
// creates — its products `E2E-TILL-<run>-…`, its section «e2e Fruit <run>», its team member «E2E Till <run>», its
// checks and sales — is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { ensureIssuer, snapshotSeries } from './invoice-helpers';
import { cleanSales, drawerOff, newestSaleOf, openTillCart, restoreDrawer, shots, stamp, VIEWPORTS } from './sale-helpers';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const SECTION = `e2e Fruit ${RUN}`;
const MEMBER = `E2E Till ${RUN}`;
let issuer: Awaited<ReturnType<typeof ensureIssuer>>;
let coffee: Product;
let steak: Product;
let cake: Product;
let apples: Product;
let sectionId: string;
let memberId: string;

test.beforeAll(async ({ browser }) => {
  snapshotSeries();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  coffee = await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-TILL-${RUN}-C`, price: 150, tax_category_key: 'restaurant.drink' });
  steak = await createProduct(context, { name: `E2E Steak ${RUN}`, sku: `E2E-TILL-${RUN}-S`, price: 2000, tax_category_key: 'restaurant.drink' });
  cake = await createProduct(context, { name: `E2E Cake ${RUN}`, sku: `E2E-TILL-${RUN}-K`, price: 400, tax_category_key: 'restaurant.drink' });
  apples = await createProduct(context, {
    name: `E2E Apples ${RUN}`,
    sku: `E2E-TILL-${RUN}-A`,
    price: 300,
    unit: 'kg',
    pricing_unit: 'kg',
    tax_category_key: 'product.super_reduced',
  });
  const section = await api<{ id: string }>(context, A, 'POST', '/sale/departments', { name: SECTION, tax_category_key: 'product.super_reduced' });
  expect(section.status, 'the section').toBe(201);
  sectionId = section.data.id;
  issuer = await ensureIssuer(context);
  const member = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: MEMBER, last_name: 'Team' });
  expect(member.status, 'the team member').toBe(201);
  memberId = member.data.id;
  await context.close();
});

test.afterAll(() => {
  try {
    cleanSales();
    cleanInventory();
    psql(`delete from staff_member where id = '${memberId}'`);
  } finally {
    restoreDrawer();
  }
});

async function tillReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await shown(page).locator(`[data-testid=pos-product-${coffee.id}]`).waitFor({ state: 'visible' });
}

/** The check on screen: on a phone it is the drawer behind its button. */
async function cartReady(page: Page): Promise<void> {
  await tillReady(page);
  await openTillCart(page);
  await shown(page).locator('[data-testid=pos-total]').waitFor({ state: 'visible' });
  await untilStill(page);
}

const lineOf = (page: Page, name: string) => shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: name }).first();
const lineId = async (page: Page, name: string) => (await lineOf(page, name).getAttribute('data-testid'))?.replace('pos-line-', '') ?? '';
const total = (page: Page) => shown(page).locator('[data-testid=pos-total]');

async function add(page: Page, product: Product): Promise<void> {
  await shown(page).locator(`[data-testid=pos-product-${product.id}]`).click();
  await expect(lineOf(page, product.name)).toBeVisible();
}

/** Starts from an empty check: whatever another test left on screen is parked out of the way. */
async function freshTill(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-cart-empty]')).toBeVisible();
}

async function methodIds(context: BrowserContext): Promise<Record<string, string>> {
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  return Object.fromEntries(methods.data.rows.map((row) => [row.type, row.id]));
}

async function checkOf(context: BrowserContext, label: string): Promise<{ id: string; status: string } | undefined> {
  const res = await api<{ rows: { id: string; label: string; status: string }[] }>(context, A, 'GET', '/sale/orders?status=open&limit=100');
  return res.data.rows.find((row) => row.label === label);
}

/** How a check of «Open checks» reads: its row's width and bottom, how many lines its title and its «time · amount»
 *  take, by how many pixels their text runs past the row (0 when it fits), how far in from the row's left edge
 *  the text starts, how far apart the title's lines are (in times its font size) and how many of those lines are cut. A line is cut when one of its corners falls outside a box,
 *  between the text and the check's card, that hides what overflows it: the row is a button with rounded corners and
 *  the card hides what runs past its border. `getBoundingClientRect` alone does not see it. */
async function reading(row: Locator): Promise<{ width: number; bottom: number; lines: number[]; spill: number; indent: number; spacing: number; cut: number }> {
  return row.evaluate((button) => {
    const box = button.getBoundingClientRect();
    const texts = ['.pos-checks__name', '.pos-checks__meta'].map((part) => {
      const range = document.createRange();
      range.selectNodeContents(button.querySelector(part)!);
      return range;
    });
    const lines = texts.map((text) => new Set([...text.getClientRects()].map((line) => Math.round(line.top))).size);
    const spill = Math.max(0, ...texts.map((text) => text.getBoundingClientRect()).flatMap((text) => [box.left - text.left, text.right - box.right]));
    const indent = Math.min(...texts.map((text) => text.getBoundingClientRect().left)) - box.left;
    const tops = [...new Set([...texts[0].getClientRects()].map((line) => line.top))].sort((a, b) => a - b);
    const spacing = Math.min(...tops.slice(1).map((top, i) => top - tops[i])) / parseFloat(getComputedStyle(button.querySelector('.pos-checks__name')!).fontSize);
    const card = button.closest('ion-item')!;
    const clips: { left: number; top: number; right: number; bottom: number; radius: number }[] = [];
    let node: Element | null = button.querySelector('.pos-checks__text');
    while (node && node !== card.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflow !== 'visible' && !['inline', 'contents'].includes(style.display)) {
        const { left, top } = node.getBoundingClientRect();
        const [x, y] = [left + node.clientLeft, top + node.clientTop];
        clips.push({ left: x, top: y, right: x + node.clientWidth, bottom: y + node.clientHeight, radius: Math.max(0, parseFloat(style.borderTopLeftRadius) - node.clientLeft) || 0 });
      }
      node = node.assignedSlot ?? node.parentElement ?? ((node.parentNode as ShadowRoot | null)?.host ?? null);
    }
    const shown = (x: number, y: number) =>
      clips.every((c) => Math.hypot(Math.max(c.left + c.radius - x, x - c.right + c.radius, 0), Math.max(c.top + c.radius - y, y - c.bottom + c.radius, 0)) <= c.radius + 1);
    const cut = texts
      .flatMap((text) => [...text.getClientRects()])
      .filter((line) => ![[line.left, line.top], [line.right, line.top], [line.left, line.bottom], [line.right, line.bottom]].every(([x, y]) => shown(x, y))).length;
    return { width: box.width, bottom: box.bottom, lines, spill: Math.round(spill), indent: Math.round(indent), spacing, cut };
  });
}

// The till goes through 390 twice, and the first time its drawer was opened. The second time the open
// drawer covers the cart button, and a spec that tapped it again waited for it until the test's time ran out: this is
// what fails here when `openTillCart` taps whatever the drawer's state. The CPU runs 20 times slower, as on a busy
// machine, but that does not make the other fault certain (reading the button before the till has laid itself out
// for the new window, a frame after the resize): `sale-helpers.spec.ts` catches that one, with a till that is late on
// purpose.
test('the check is on screen at each size, whatever the size before, on a busy machine too', async ({ page }) => {
  test.setTimeout(90_000);
  await freshTill(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 });
  try {
    const [phone, tablet, desktop] = VIEWPORTS;
    for (const size of [phone, tablet, desktop, phone, tablet]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await cartReady(page);
      await expect(total(page), `the check at ${size.label}`).toBeInViewport();
    }
  } finally {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
});

test('SALE-F09, F10: an open-price line by its section, and apples sold by weight', async ({ page, context }) => {
  await freshTill(page);
  await shown(page).locator('[data-testid=pos-open-price-tile]').click();
  const amount = page.locator('[data-testid=pos-open-price-amount]:visible');
  await expect(amount).toBeVisible();
  for (const key of ['4', 'dot', '5']) await page.locator(`[data-testid=pos-key-${key}]:visible`).click();
  await expect(amount).toContainText('4.50');
  await page.locator(`[data-testid=pos-department-${sectionId}]:visible`).click();
  await page.locator('[data-testid=pos-open-price-add]:visible').click();
  await expect(lineOf(page, SECTION)).toContainText('4.50');

  await add(page, apples);
  const apple = lineOf(page, apples.name);
  await expect(apple.locator('[data-testid=pos-qty-unit]')).toHaveText('kg');
  const quantity = apple.locator('[data-testid=pos-qty-field]');
  await quantity.fill('0.75');
  await quantity.press('Enter');
  // The server values the weight: 0.75 kg × €3.00.
  await expect(apple).toContainText('2.25');
  await expect(total(page)).toContainText('6.75');
  await shots(page, 'APP-SALE-SALE-F09-F10', cartReady, { width: 1440, height: 900 });

  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await sheet.locator(`[data-testid=sale-checkout-method-${(await methodIds(context)).card}]`).click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await page.locator('[data-testid=sale-document-close]').click();
  const sale = await newestSaleOf(context, apples.sku);
  expect(sale.lines.map((line) => [line.name, line.quantity, line.line_total])).toEqual([
    [SECTION, '1.000', 450],
    [apples.name, '0.750', 225],
  ]);
});

test('SALE-F14, F15, F16, F21: a line discounted, one on the house, one sold by a team member, and the guest check', async ({ page }) => {
  await freshTill(page);
  await add(page, steak);
  await add(page, cake);
  await add(page, coffee);

  // F14: −10 % on the steak, from its price tag.
  const steakId = await lineId(page, steak.name);
  // The price tag is outlined until the line has a discount, then filled (the current product's icons).
  const steakTag = lineOf(page, steak.name).locator(`[data-testid=pos-line-${steakId}-discount] ion-icon`);
  await expect(steakTag).toHaveAttribute('name', 'pricetag-outline');
  await lineOf(page, steak.name).locator(`[data-testid=pos-line-${steakId}-discount]`).click();
  for (const key of ['1', '0']) await page.locator(`[data-testid=pos-key-${key}]:visible`).click();
  await expect(page.locator('[data-testid=pos-discount-value]:visible')).toContainText('10');
  await page.locator('[data-testid=pos-discount-apply]:visible').click();
  await expect(lineOf(page, steak.name)).toContainText('−10');
  await expect(lineOf(page, steak.name)).toContainText('18.00');
  await expect(steakTag).toHaveAttribute('name', 'pricetag');

  // F15: the cake on the house.
  const cakeId = await lineId(page, cake.name);
  await lineOf(page, cake.name).locator(`[data-testid=pos-line-${cakeId}-gift]`).click();
  await expect(lineOf(page, cake.name)).toContainText('0.00');

  // F16: who serves the check from now on, then the coffee's line back to the check's professional.
  await shown(page).locator('[data-testid=pos-staff-chip]').click();
  await page.locator(`[data-testid=pos-staff-${memberId}]:visible`).click();
  await expect(shown(page).locator('[data-testid=pos-staff-chip]')).toContainText(MEMBER);
  await add(page, apples);
  const appleId = await lineId(page, apples.name);
  await expect(lineOf(page, apples.name).locator(`[data-testid=pos-line-${appleId}-staff]`)).toContainText(MEMBER);
  await expect(total(page)).toContainText('22.50');
  await shots(page, 'APP-SALE-SALE-F14-F15-F16', cartReady, { width: 1440, height: 900 });

  // F21: the guest check with the lines, the discount and the total; never an invoice.
  await shown(page).locator('[data-testid=pos-prebill]').click();
  const prebill = page.locator('[data-testid=pos-prebill-paper]:visible');
  await expect(prebill).toContainText(steak.name);
  await expect(prebill).toContainText('22.50');
  await shots(
    page,
    'APP-SALE-SALE-F21',
    async (p) => {
      await p.locator('[data-testid=pos-prebill-paper]:visible').waitFor({ state: 'visible' });
    },
    { width: 1440, height: 900 },
  );
  await page.locator('[data-testid=pos-prebill-close]:visible').click();
  await expect(prebill).toBeHidden();
});

test('SALE-F14, F17, F21 (hub#457, hub#3573): 10 % off the whole check says what it takes off, in the foot, on the bill and in «Open checks»', async ({ page, context }) => {
  await freshTill(page);
  await add(page, coffee);
  await add(page, coffee);
  await add(page, cake);
  await expect(total(page)).toContainText('7.00');

  // F14: −10 % on the check, from the foot's price tag: 1.50 × 2 + 4.00 lose 0.70, never «−0.00». The tag is
  // outlined until the check has a discount, then filled.
  const footTag = shown(page).locator('[data-testid=pos-ticket-discount] ion-icon');
  await expect(footTag).toHaveAttribute('name', 'pricetag-outline');
  await shown(page).locator('[data-testid=pos-ticket-discount]').click();
  for (const key of ['1', '0']) await page.locator(`[data-testid=pos-key-${key}]:visible`).click();
  await expect(page.locator('[data-testid=pos-discount-value]:visible')).toContainText('10');
  await page.locator('[data-testid=pos-discount-apply]:visible').click();
  const row = shown(page).locator('[data-testid=pos-ticket-discount-row]');
  await expect(row).toContainText('−10');
  await expect(row).toContainText('−€0.70');
  await expect(total(page)).toContainText('6.30');
  await expect(footTag).toHaveAttribute('name', 'pricetag');
  await shots(page, 'APP-SALE-SALE-F14-TICKET', cartReady);

  // F21: the bill names the same discount, so its lines (7.00) less it make its total (6.30).
  await shown(page).locator('[data-testid=pos-prebill]').click();
  const prebill = page.locator('[data-testid=pos-prebill-paper]:visible');
  await expect(prebill.locator('.pos-bill__discount')).toContainText('−€0.70');
  await expect(prebill.locator('.pos-bill__total')).toContainText('6.30');
  // The bill says who the business is (hub#458): never «My business» once Invoicing has its issuer.
  await expect(prebill.locator('[data-testid=pos-prebill-tax-id]')).toContainText(issuer.tax_id);
  await expect(prebill.locator('.pos-bill__business')).toHaveText(issuer.legal_name);
  await shots(page, 'APP-SALE-SALE-F21-TICKET', async (p) => {
    await p.locator('[data-testid=pos-prebill-paper]:visible').waitFor({ state: 'visible' });
  });
  await page.locator('[data-testid=pos-prebill-close]:visible').click();
  await expect(prebill).toBeHidden();

  // F17 (hub#3573): parked, «Open checks» lists it at the total it charges, 6.30, never its lines' 7.00.
  const label = `e2e Discounted ${RUN}`;
  await shown(page).locator('ion-button[data-testid=pos-park]').click();
  await page.locator('input[data-testid=pos-park-name]:visible').fill(label);
  await page.locator('[data-testid=pos-park-confirm]:visible').click();
  await expect(toastSaying(page, `Parked as “${label}”`)).toBeVisible();
  const parked = await checkOf(context, label);
  const listed = shown(page).locator(`[data-testid=pos-parked-${parked?.id}] .pos-checks__meta`);
  await shots(page, 'APP-SALE-SALE-F17-DISCOUNTED', async (p) => {
    await cartReady(p);
    const open = shown(p).locator('[data-testid=pos-checks]');
    if (!(await open.isVisible())) await shown(p).locator('[data-testid=pos-open-checks]').click();
    await expect(listed).toContainText('€6.30');
  });
});

test('SALE-F03: a check charged part by card and the rest in cash, with its change', async ({ page, context }) => {
  await freshTill(page);
  await add(page, steak);
  await expect(total(page)).toContainText('20.00');
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  const byType = await methodIds(context);
  // «Split the payment» carries the current product's arrows.
  await expect(sheet.locator('[data-testid=sale-checkout-split] ion-icon')).toHaveAttribute('name', 'swap-horizontal-outline');
  await shots(
    page,
    'CLOSE-SALE-SALE-F03-SPLIT',
    async (p) => {
      await p.locator('[data-testid=sale-checkout-modal] [data-testid=sale-checkout-split]').waitFor({ state: 'visible' });
    },
    { width: 1440, height: 900 },
  );
  await sheet.locator('[data-testid=sale-checkout-split]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText('20.00');
  // With nothing typed, the amount of the payment already says what «Add this payment» takes: all that is
  // left (hub#2017); a key replaces it.
  const amount = sheet.locator('[data-testid=sale-checkout-tendered]');
  await sheet.locator(`[data-testid=sale-checkout-method-${byType.card}]`).click();
  await expect(amount).toContainText('20.00');
  for (const key of ['1', '2']) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await expect(amount).toContainText('12.00');
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText('8.00');
  await sheet.locator(`[data-testid=sale-checkout-method-${byType.cash}]`).click();
  await expect(amount).toContainText('8.00');
  await shots(page, 'APP-SALE-SALE-F03-REST', async (p) => {
    await p.locator('[data-testid=sale-checkout-modal] [data-testid=sale-checkout-tendered]').waitFor({ state: 'visible' });
  });
  for (const key of ['1', '0']) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await expect(amount).toContainText('10.00');
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText('2.00');
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(2);
  await shots(
    page,
    'APP-SALE-SALE-F03',
    async (p) => {
      await p.locator('[data-testid=sale-checkout-modal] [data-testid=sale-checkout-leg]').first().waitFor({ state: 'visible' });
    },
    { width: 1440, height: 900 },
  );
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await page.locator('[data-testid=sale-document-close]').click();
  const sale = await newestSaleOf(context, steak.sku);
  expect(sale.payments.map((p) => [p.method_type, p.amount, p.tendered, p.change])).toEqual([
    ['card', 1200, 1200, 0],
    ['cash', 800, 1000, 200],
  ]);
});

test('SALE-F17, F18: a check parked and taken back from «Open checks», another deleted there', async ({ page, context }) => {
  // Long enough to take two lines of «Open checks» at every size.
  const kept = `e2e Terrace by the window, birthday party of twelve ${RUN}`;
  const dropped = `e2e Bar ${RUN}`;
  await freshTill(page);
  for (const [label, product] of [
    [dropped, cake],
    [kept, coffee],
  ] as const) {
    await add(page, product);
    await shown(page).locator('ion-button[data-testid=pos-park]').click();
    const name = page.locator('input[data-testid=pos-park-name]:visible');
    await name.fill(label);
    await page.locator('[data-testid=pos-park-confirm]:visible').click();
    await expect(toastSaying(page, `Parked as “${label}”`)).toBeVisible();
    await expect(shown(page).locator('[data-testid=pos-cart-empty]')).toBeVisible();
  }
  const keptCheck = await checkOf(context, kept);
  const droppedCheck = await checkOf(context, dropped);
  expect([keptCheck?.status, droppedCheck?.status]).toEqual(['open', 'open']);

  await shown(page).locator('[data-testid=pos-open-checks]').click();
  const list = shown(page).locator('[data-testid=pos-checks]');
  const keptRow = list.locator(`[data-testid=pos-parked-${keptCheck?.id}]`);
  await expect(keptRow).toContainText(kept);
  await shots(
    page,
    'APP-SALE-SALE-F17-F18',
    async (p) => {
      await cartReady(p);
      const open = shown(p).locator('[data-testid=pos-checks]');
      if (!(await open.isVisible())) await shown(p).locator('[data-testid=pos-open-checks]').click();
      await open.waitFor({ state: 'visible' });
    },
    { width: 1440, height: 900 },
  );
  if (!(await list.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();

  // F18: the bin arms on the first tap and says so on screen, under its check (hub#463); the second deletes it.
  const ARMED = 'Tap again to delete — this voids the check';
  const bin = list.locator(`[data-testid=pos-parked-${droppedCheck?.id}-delete]`);
  const armed = list.locator(`[data-testid=pos-parked-${droppedCheck?.id}-confirm]`);
  await shots(
    page,
    'APP-SALE-SALE-F18-armed',
    async (p) => {
      await cartReady(p);
      const open = shown(p).locator('[data-testid=pos-checks]');
      if (!(await open.isVisible())) await shown(p).locator('[data-testid=pos-open-checks]').click();
      await open.waitFor({ state: 'visible' });
      const hint = open.locator(`[data-testid=pos-parked-${droppedCheck?.id}-confirm]`);
      // Disarmed first, so this tap arms the bin instead of deleting the check.
      await hint.waitFor({ state: 'hidden' });
      await open.locator(`[data-testid=pos-parked-${droppedCheck?.id}-delete]`).click();
      await expect(hint).toHaveText(ARMED);
    },
    { width: 1440, height: 900 },
  );
  if (!(await list.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();
  // Armed, the check still reads whole beside its hint: as wide as before, its title and its «time · amount» each on
  // one line inside it from its left edge, and the hint on a line of its own underneath. A long title takes the lines
  // it needs, and the row grows with it without cutting a letter. Also on the landscape tablet, 1280×800.
  const row = list.locator(`[data-testid=pos-parked-${droppedCheck?.id}]`);
  for (const size of [...VIEWPORTS, { label: '1280', width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    await cartReady(page);
    if (!(await list.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();
    await armed.waitFor({ state: 'hidden' });
    await untilStill(page);
    const long = await reading(keptRow);
    expect(long.lines[0], `${size.label}: lines of the long title`).toBeGreaterThan(1);
    expect(long.cut, `${size.label}: lines of the long check cut by its row`).toBe(0);
    expect(long.spacing, `${size.label}: the long title's lines, in times its font size apart`).toBeGreaterThanOrEqual(1.2);
    expect(long.spill, `${size.label}: px of the long check's text past its row`).toBe(0);
    const disarmed = await reading(row);
    expect(disarmed.cut, `${size.label}: lines of the check cut by its row`).toBe(0);
    await bin.click();
    await expect(armed).toHaveText(ARMED);
    const read = await reading(row);
    const hint = (await armed.boundingBox())!;
    expect(Math.abs(read.width - disarmed.width), `${size.label}: the armed check narrowed`).toBeLessThan(1);
    expect(read.lines, `${size.label}: lines of the title and of «time · amount»`).toEqual([1, 1]);
    expect(read.spill, `${size.label}: px of the check's text past its row`).toBe(0);
    expect(hint.y, `${size.label}: the hint sits under the check`).toBeGreaterThanOrEqual(read.bottom - 1);
    expect(read.indent, `${size.label}: px between the row's left edge and its text, aligned with the hint`).toBe(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await cartReady(page);
  if (!(await list.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();
  await armed.waitFor({ state: 'hidden' });
  const disarmedAt = await bin.boundingBox();
  await bin.click();
  await expect(bin).toHaveAttribute('aria-label', ARMED);
  await expect(armed).toBeVisible();
  await expect(armed).toHaveText(ARMED);
  // The hint takes a line of its own: the armed bin stays where the first tap was, so the second lands on it.
  const armedAt = await bin.boundingBox();
  expect(Math.abs(armedAt!.x - disarmedAt!.x), 'the armed bin moved sideways').toBeLessThan(1);
  expect(Math.abs(armedAt!.y - disarmedAt!.y), 'the armed bin moved up or down').toBeLessThan(1);
  await bin.click();
  await expect(list.locator(`[data-testid=pos-parked-${droppedCheck?.id}]`)).toHaveCount(0);
  expect(await checkOf(context, dropped)).toBeUndefined();

  // F17: back on screen with its line.
  await keptRow.click();
  await expect(lineOf(page, coffee.name)).toBeVisible();
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(kept);
});
