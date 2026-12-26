// A new quote always starts from the template for new documents (INVOICE-F39), in Chrome at the three sizes: also when
// another template was saved from a sheet that was then left through «My apps» with its changes discarded. Ionic keeps the
// page of that sheet, and «New quote» shows that same page again. What the run makes is deleted.
// flow: INVOICE-F39
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { openDialog, pickInMenu } from './invoice-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { A } from './stack';
import { compactBar, openApps, pressBarAction } from './topbar';
import { question } from './unsaved-back-helpers';

const RUN = stamp();
const EVENTS = `e2e Eventos ${RUN}`;
const EVENTS_COLOR = 'rgb(170, 51, 0)';

const dropTemplates = () => psql("delete from invoice_documenttemplate where name like 'e2e Eventos %' or name like 'e2e Prueba %'");
test.beforeAll(dropTemplates);
test.afterAll(dropTemplates);

const tid = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=${id}]`);

/** «New quote» of the list, in the open app. */
async function newQuote(page: Page): Promise<void> {
  await tid(page, 'quote-list-add').click();
  await page.waitForURL(/\/invoice\/quotes\/new$/);
  await expect(tid(page, 'quote-sheet-paper')).toBeVisible();
}

/** The sheet saved as a new template that is not the one for new documents. */
async function saveAsTemplate(page: Page, name: string): Promise<void> {
  if (await compactBar(page)) await pressBarAction(page, 'sheet-template-keep');
  else await pickInMenu(page, tid(page, 'sheet-more'), 'sheet-template-menu', 'keep');
  const dialog = openDialog(page, 'invoice-template-form');
  await dialog.locator('[data-testid=invoice-template-name] input').fill(name);
  await dialog.locator('[data-testid=invoice-template-color] input').fill('#6A1B9A');
  await dialog.locator('[data-testid=invoice-template-form-submit]').click();
  await expect(dialog).toBeHidden();
  await expect(tid(page, 'sheet-heading')).toHaveCSS('color', 'rgb(106, 27, 154)');
}

/** From the sheet to Invoicing through «My apps», discarding what is written, and to its quotes. */
async function leaveThroughMyApps(page: Page): Promise<void> {
  const apps = await openApps(page);
  await apps.locator('[data-testid=apps-launcher-app]', { hasText: 'Invoicing' }).click();
  await question(page).locator('.ep-form-modal__submit').click();
  await page.waitForURL(/\/invoice\/invoices$/);
  await tid(page, 'tab-quotes').click();
  await page.waitForURL(/\/invoice\/quotes$/);
}

for (const size of THREE_SIZES) {
  test(`INVOICE-F39 at ${size.label}: after another template is saved from a discarded sheet, a new quote starts blank from the one for new documents`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const events = { name: `${EVENTS} ${size.label}`, color: '#aa3300', notes: 'Half in advance', is_default: true };
    expect((await api(page.context(), A, 'POST', '/invoice/templates', events)).status).toBe(201);

    await newQuote(page);
    await tid(page, 'sheet-customer-name').fill('Bodas Mar');
    await saveAsTemplate(page, `e2e Prueba ${RUN} ${size.label}`);
    await leaveThroughMyApps(page);

    await newQuote(page);
    await expect(tid(page, 'sheet-heading')).toHaveCSS('color', EVENTS_COLOR);
    await expect(tid(page, 'sheet-customer-name')).toHaveValue('');
    await expect(tid(page, 'sheet-footnote')).toHaveValue('Half in advance');
    await capture(page, `invoice-new-quote-template-${size.label}`);
  });
}
