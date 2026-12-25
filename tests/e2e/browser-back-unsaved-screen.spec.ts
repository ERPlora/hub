// flow: BASE-F05, BASE-F92, INVOICE-F03, INVOICE-F28, INVOICE-F36, CUSTOMER-F04 — the browser's Back with something not
// saved, when the visit starts on the list: a bookmark or a link, so nothing of the Hub is behind it in the history.
// Every press asks «Discard changes?», the address stays the screen's and no number of presses leaves the Hub. What is
// open over the screen (the assistant's panel on a phone, a window) closes first. In a computer's size and a phone's.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { captureStill, openPanel, panel } from './assistant-panel';
import { BEFORE, browserBack, firstPage, ownerSignedInForTheFile } from './browser-back-helpers';
import { cleanUp, createCard, e2eName } from './customer-helpers';
import { presentedDialog } from './inventory-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { askedQuestion, discardChanges, noQuestion } from './unsaved-back-helpers';

const [DESK, , PHONE] = FLEET_SIZES;
const TYPED = 'E2E not saved';
const SHEET_ROW = 'sheet-row-1-description';

appsOnForTheFile(['customer', 'invoice']);
ownerSignedInForTheFile();
test.afterAll(() => cleanUp());

/** What the person left without saving, still on the screen at its address. */
interface Unsaved {
  field: Locator;
  address: string;
}

async function kept(page: Page, { field, address }: Unsaved): Promise<void> {
  await noQuestion(page);
  await expect(field).toHaveValue(TYPED);
  await expect(page).toHaveURL(address);
  await untilStill(page);
}

/** Asked, answered with «Keep editing» and with Back in turn, and asked again: the address never moves. */
async function backAlwaysAsks(page: Page, unsaved: Unsaved): Promise<void> {
  for (const way of ['Keep editing', 'Back', 'Keep editing'] as const) {
    const asked = await askedQuestion(page, () => browserBack(page), `Back, then «${way}»`);
    await expect(page).toHaveURL(unsaved.address);
    if (way === 'Back') await browserBack(page);
    else await asked.locator('.ep-form-modal__cancel').click();
    await kept(page, unsaved);
  }
}

/** «Discard changes» goes to the list, and the next Back leaves the visit. `written` is the field's `data-testid`: until
 *  Ionic hides its screen, a moment after the list has come in, the browser itself still asks on the way out (BASE-F143). */
async function discardGoesToTheList(page: Page, list: string, written: string): Promise<void> {
  await discardChanges(page, () => browserBack(page));
  await expect(page).toHaveURL(list);
  await expect(page.locator(`[data-testid=${written}]:not(.ion-page-hidden *)`)).toHaveCount(0);
  await untilStill(page);
  await browserBack(page);
  await expect(page).toHaveURL(BEFORE);
}

async function writeSheet(page: Page, list: string, add: string): Promise<Unsaved> {
  await firstPage(page, `${A}${list}`);
  await shown(page).locator(`[data-testid=${add}]`).click();
  await expect(page).toHaveURL(`${A}${list}/new`);
  const field = shown(page).locator(`[data-testid=${SHEET_ROW}]`);
  await field.fill(TYPED);
  await untilStill(page);
  return { field, address: `${A}${list}/new` };
}

for (const size of [DESK, PHONE]) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size, hasTouch: size === PHONE });

    for (const { flow, list, add } of [
      { flow: 'INVOICE-F36', list: '/invoice/quotes', add: 'quote-list-add' },
      { flow: 'INVOICE-F03', list: '/invoice/invoices', add: 'invoice-list-add' },
    ]) {
      test(`${flow}: over ${list}, Back on the sheet asks every time and what was written stays`, async ({ page }) => {
        await login(page, A);
        const sheet = await writeSheet(page, list, add);
        await backAlwaysAsks(page, sheet);
        await discardGoesToTheList(page, `${A}${list}`, SHEET_ROW);
      });
    }

    test('CUSTOMER-F04: over Customers, Back on a card being edited asks every time', async ({ page, context }) => {
      await login(page, A);
      const card = await createCard(context, { name: e2eName('Back edit') });
      const list = `${A}/customer/customers`;
      await firstPage(page, list);
      await shown(page).getByText(card.name).first().click();
      const address = `${A}/customer/customers/${card.id}`;
      await expect(page).toHaveURL(address);
      await shown(page).locator('[data-testid=customer-detail-edit]').click();
      const field = shown(page).locator('[data-testid=customer-form-city] input');
      await field.fill(TYPED);
      await untilStill(page);

      await backAlwaysAsks(page, { field, address });
      await discardGoesToTheList(page, list, 'customer-form-city');
    });

    test('CUSTOMER-F01: a window with something typed over the first page asks every time', async ({ page }) => {
      await login(page, A);
      const list = `${A}/customer/customers`;
      await firstPage(page, list);
      const form = await presentedDialog(page, 'customer-create', () => shown(page).locator('[data-testid=customer-list-add]').click());
      const address = page.url();
      const field = form.locator('[data-testid=customer-form-name] input');
      await field.fill(TYPED);

      await backAlwaysAsks(page, { field, address });
      await discardChanges(page, () => browserBack(page));
      await expect(form).toBeHidden();
      await expect(page).toHaveURL(list);
      await untilStill(page);
      await browserBack(page);
      await expect(page).toHaveURL(BEFORE);
    });
  });
}

test('BASE-F92: on a phone, Back over a sheet not saved closes the assistant’s panel first and asks at the next press', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await login(page, A);
  const sheet = await writeSheet(page, '/invoice/quotes', 'quote-list-add');
  await openPanel(page);
  await untilStill(page);

  await browserBack(page);
  await expect(panel(page)).toBeHidden();
  await kept(page, sheet);
  await backAlwaysAsks(page, sheet);
});

test('BASE-F05: the question over the sheet, in the three sizes', async ({ page }) => {
  await login(page, A);
  const sheet = await writeSheet(page, '/invoice/quotes', 'quote-list-add');
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    const asked = await askedQuestion(page, () => browserBack(page));
    await captureStill(page, `HUB-4317-ASKS-${size.width}x${size.height}`);
    await asked.locator('.ep-form-modal__cancel').click();
    await kept(page, sheet);
    await captureStill(page, `HUB-4317-KEPT-${size.width}x${size.height}`);
  }
});
