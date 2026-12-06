// flow: BASE-F84
// «An approval is needed» shows its
// whole PIN pad, the four rows with the 0 and erase, without scrolling, at a phone, a low phone, a tablet and a desk
// (Square's and Toast's manager override: the dialog fits its pad), in Spanish, whose texts are the longest. Opened
// from a real app that asks for it: the cashier
// (employee@example.com, who may not void) voids a charged ticket in Sales, and the owner approves it on the cashier's
// device with a PIN that has a 0, after erasing a wrong digit; «Approved by <name>» and the ticket is voided. On a
// screen too short for the whole pad (a laptop's browser) the dialog stays on screen and its content scrolls. The
// owner's PIN exists only while this file runs, after the cashier has entered (a PIN in hub `a` turns every browser's
// way in into the PIN pad: base-access.spec.ts), and everything this file creates goes with it (`afterAll`).
import { expect, type Locator, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { approvalDialog, forgetThePin, forgetThePinAndTheApprovalsSince, ownerChoosesPin, type Side } from './approval-helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { findSale, leaveTheTill, ownerAtSales } from './sale-approval-helpers';
import { cashiersTill, chargeByApi, cleanSales, restoreDrawer, type SaleOut, stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';
import { discardChanges } from './unsaved-back-helpers';

const KEY = 'FIX-HUB-BASE-APPROVAL-KEYPAD-CUT-ON-TABLET-DESKTOP';
const SKU = `E2E-BAPR-${stamp()}`;
/** The key the cut hid: the PIN has a 0. */
const OWNER_PIN = '2580';
/** A phone, a tablet and a desk (the SaaS panel's `VIEWPORTS`), and the low phone the fleet sweeps (an iPhone SE). */
const VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
  { label: '375', width: 375, height: 667 },
];
/** A desk shorter than the dialog with its whole pad (a laptop's browser with its bars). */
const SHORT = { label: 'short', width: 1280, height: 600 };
/** The ticket of the wrong PIN. */
const WRONG = 'wrong';

test.describe.configure({ mode: 'serial' });

let owner: Side;
let cashier: Side;
let started = '';
let ownerName = '';
const tickets = new Map<string, SaleOut>();

/** The owner's approvals of a void spent since this file started. */
const spentVoids = (): number =>
  Number(
    psql(
      `SELECT count(*) FROM base_approval WHERE operation = 'sale.sale.void' AND used_at IS NOT NULL AND approved_by = '${ownerName}' AND created_at >= '${started}'`,
    ),
  );

test.beforeAll(async ({ browser }) => {
  started = psql('SELECT now()::text');
  const side = await ownerAtSales(browser);
  owner = side;
  ownerName = side.name;
  await createProduct(owner.context, { name: 'E2E Base approval', sku: SKU, price: 450, tax_category_key: 'product.generic' });
  // The cashier enters while nobody of the business has a PIN: the way in is erplora.com's, as every spec's.
  cashier = await cashiersTill(browser);
  const till = cashier.context;
  for (const label of [...VIEWPORTS.map((viewport) => viewport.label), SHORT.label, WRONG]) {
    tickets.set(label, await chargeByApi(till, { lines: [{ product: SKU }], payments: [{ method: 'card' }] }));
  }
  // In Spanish (the Hub's language cookie, as the sign-in sets it): the longest texts above the pad.
  await till.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  // Only now the owner chooses a PIN («My profile»): who may approve, on the cashier's device.
  forgetThePin();
  await ownerChoosesPin(owner.context, OWNER_PIN);
});

test.afterAll(async () => {
  forgetThePinAndTheApprovalsSince(started, 'sale.sale.void');
  cleanSales();
  cleanInventory();
  restoreDrawer();
  await leaveTheTill(cashier, owner);
});

/** «Void» on `sale`: its own button where the row has room, otherwise in its «⋮» menu. */
async function askToVoid(page: Page, sale: SaleOut): Promise<void> {
  await rowAction(page, 'sales-table', sale.id, 'void');
  const modal = page.locator('ion-modal[data-testid=sale-void]');
  await expect(modal).toBeVisible();
  await modal.locator('[data-testid=sale-void-reason] textarea').fill('e2e approval pad');
  await modal.locator('[data-testid=sale-void-submit]').click();
}

/** The dialog open on `sale`'s void at `viewport`, on the owner's pad. */
async function openOnThePad(page: Page, sale: SaleOut, viewport: { width: number; height: number }): Promise<Locator> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await findSale(page, sale);
  await askToVoid(page, sale);
  const dialog = approvalDialog(page);
  await expect(dialog.getByTestId('approval-action')).toHaveText(/^(Approving: Void a sale|Se aprueba: Anular una venta)$/);
  // The owner's face, when there is a choice; with one person the pad is already theirs.
  await expect(dialog.getByTestId('pinpad').or(dialog.getByTestId('pin-face').first())).toBeVisible();
  if (await dialog.getByTestId('pin-face').count()) {
    await dialog.getByTestId('pin-face').filter({ hasText: /owner/i }).first().click();
  }
  await expect(dialog.getByTestId('pinpad')).toBeVisible();
  await untilStill(page);
  return dialog;
}

/** «Cancel» on the pad, then on the void window under it: the reason typed there is a change, so it asks first
 *  (BASE-F05) and the person discards it. */
async function cancelPadAndVoid(page: Page, dialog: Locator): Promise<void> {
  await dialog.getByTestId('approval-cancel').click();
  await expect(dialog).toBeHidden();
  const modal = page.locator('ion-modal[data-testid=sale-void]');
  await discardChanges(page, () => modal.locator('[data-testid=sale-void-cancel]').click());
  await expect(modal).toBeHidden();
}

/** The last row of the pad (the 0 and erase) lies inside the dialog's visible frame and the screen, unscrolled. */
async function expectWholePad(page: Page, dialog: Locator, label: string): Promise<void> {
  const frame = await dialog.locator('.modal-wrapper').boundingBox();
  const screen = page.viewportSize();
  expect(frame, `the dialog's frame at ${label}`).not.toBeNull();
  expect(screen).not.toBeNull();
  const bottom = Math.min(frame!.y + frame!.height, screen!.height);
  const right = Math.min(frame!.x + frame!.width, screen!.width);
  for (const id of ['pinpad-key-0', 'pinpad-erase', 'pinpad-key-1']) {
    const key = await dialog.getByTestId(id).boundingBox();
    expect(key, `${id} at ${label}`).not.toBeNull();
    expect(key!.y, `${id} below the dialog's top at ${label}`).toBeGreaterThanOrEqual(frame!.y);
    expect(key!.x, `${id} right of the dialog's left at ${label}`).toBeGreaterThanOrEqual(frame!.x);
    expect(key!.y + key!.height, `${id} above the dialog's visible bottom at ${label}`).toBeLessThanOrEqual(bottom + 0.5);
    expect(key!.x + key!.width, `${id} left of the dialog's visible right at ${label}`).toBeLessThanOrEqual(right + 0.5);
  }
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const viewport of VIEWPORTS) {
  test(`BASE-F84: the whole PIN pad is in view at ${viewport.label} and a manager approves with a PIN that has a 0`, async () => {
    const { page } = cashier;
    const sale = tickets.get(viewport.label)!;
    const spentBefore = spentVoids();
    const dialog = await openOnThePad(page, sale, viewport);
    await expectWholePad(page, dialog, `${viewport.width}x${viewport.height}`);
    await page.screenshot({ path: shot(`${KEY}-${viewport.label}`) });

    // Erase takes a wrong digit back, then the PIN with its 0.
    const filled = dialog.locator('[data-testid=pinpad-dot].is-filled');
    await dialog.getByTestId('pinpad-key-9').click();
    await expect(filled).toHaveCount(1);
    await dialog.getByTestId('pinpad-erase').click();
    await expect(filled).toHaveCount(0);
    const name = (await dialog.getByTestId('pin-door-chosen').locator('.pin-door__name').innerText()).trim();
    for (const digit of OWNER_PIN) await dialog.getByTestId(`pinpad-key-${digit}`).click();

    const approvedBy = new RegExp(`(Approved by|Aprobado por) ${escaped(name)}`);
    await expect(toastSaying(page, approvedBy)).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.locator('ion-modal[data-testid=sale-void]')).toBeHidden();
    await expect
      .poll(async () => (await api<{ status: string }>(owner.context, A, 'GET', `/sale/sales/detail?sale_id=${sale.id}`)).data.status)
      .toBe('voided');
    // Once: the approval is spent with the void (Employees › Approvals keeps who approved it).
    expect(spentVoids()).toBe(spentBefore + 1);
  });
}

test('BASE-F84: on a screen too short for the whole pad, the dialog stays on screen and its content scrolls to the 0', async () => {
  const { page } = cashier;
  const sale = tickets.get(SHORT.label)!;
  const dialog = await openOnThePad(page, sale, SHORT);
  const frame = (await dialog.locator('.modal-wrapper').boundingBox())!;
  expect(frame.y, 'the dialog\'s top on screen').toBeGreaterThanOrEqual(0);
  expect(frame.y + frame.height, 'the dialog\'s bottom on screen').toBeLessThanOrEqual(SHORT.height);
  // The wheel over the pad, as a person scrolls it, brings its last row in.
  const one = (await dialog.getByTestId('pinpad-key-1').boundingBox())!;
  await page.mouse.move(one.x + one.width / 2, one.y + one.height / 2);
  await page.mouse.wheel(0, 600);
  await expect
    .poll(async () => {
      const zero = await dialog.getByTestId('pinpad-key-0').boundingBox();
      return zero !== null && zero.y + zero.height <= frame.y + frame.height + 0.5;
    })
    .toBe(true);
  await cancelPadAndVoid(page, dialog);
});

test('BASE-F84: a wrong PIN says those details do not approve it, in the dialog, and the till stays where it was', async () => {
  // The Hub answers the wrong PIN with a 401 (`base.approval_refused`): the dialog says so and the page is not
  // reloaded, as it would be if the SDK took that 401 for a session that ended.
  const { page } = cashier;
  const sale = tickets.get(WRONG)!;
  const spentBefore = spentVoids();
  const dialog = await openOnThePad(page, sale, VIEWPORTS[0]);
  // A mark on this page's window: a reload would take it away.
  await page.evaluate(() => Object.assign(window, { approvalE2ePage: 'same' }));
  const wrong = OWNER_PIN.split('').reverse().join('');
  for (const digit of wrong) await dialog.getByTestId(`pinpad-key-${digit}`).click();

  await expect(dialog.getByTestId('pinpad-error')).toHaveText(
    /^(Those details do not approve this\. Check the name and the PIN, and try again\.|Esos datos no aprueban esto\. Revisa el nombre y el PIN, y vuelve a intentarlo\.)$/,
  );
  expect(await page.evaluate(() => (window as { approvalE2ePage?: string }).approvalE2ePage), 'the page was reloaded').toBe('same');
  await expect(page.locator('ion-modal[data-testid=sale-void]')).toBeVisible();
  // The refusal on the pad at a phone, a tablet and a desk (one wrong attempt: each counts against the person), with
  // the whole pad still in view under it.
  for (const viewport of VIEWPORTS.slice(0, 3)) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await untilStill(page);
    await expect(dialog.getByTestId('pinpad-error')).toBeVisible();
    await expectWholePad(page, dialog, `${viewport.width}x${viewport.height} with the refusal`);
    await page.screenshot({ path: shot(`FIX-SAAS-PANEL-UNDER-DASHBOARD-PREFIX-approval-refused-${viewport.label}`) });
  }
  expect(spentVoids()).toBe(spentBefore);
  expect((await api<{ status: string }>(owner.context, A, 'GET', `/sale/sales/detail?sale_id=${sale.id}`)).data.status).not.toBe('voided');

  await cancelPadAndVoid(page, dialog);
});
