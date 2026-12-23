// The business's templates on the sheets of a quote and a manual invoice (INVOICE-F39), in Chrome at the three sizes: a
// sheet written without any template is saved as one, with its name, its logo and its colour, and takes it; the next quote
// and the next invoice start with its texts and show its look; another one is chosen in the bar on a desktop and in «⋮» on
// a tablet and a phone, and only the look changes; the PDF prints it; what the server refuses is said under its field, and a
// reason already corrected stays gone when Save stops on a colour that is none; on an Android tablet, the logo taken from
// «Photos» leaves the window open with what was typed, asking nothing.
// What the run makes is deleted.
// flow: INVOICE-F39, INVOICE-F36, INVOICE-F38, INVOICE-F33, BASE-F142
import { readFileSync } from 'node:fs';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { androidTablet } from './screen';
import { A } from './stack';
import { a4, cleanInvoices, fillCompanyInvoice, issueSheet, openDialog, pickInMenu, readyToInvoice, testImage } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { compactBar, pressBarAction } from './topbar';
import { noQuestion } from './unsaved-back-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Modelos ${RUN}`;
const REFORMS = `e2e Reformas ${RUN}`;
const WEDDINGS = `e2e Bodas ${RUN}`;
const RED = 'rgb(170, 51, 0)';
const BLUE = 'rgb(34, 85, 136)';

interface TemplateRow {
  id: string;
  name: string;
  is_default: boolean;
  own_logo: boolean;
}

const dropTemplates = () => psql(`delete from invoice_documenttemplate where name like 'e2e Reformas %' or name like 'e2e Bodas %'`);

test.beforeAll(async ({ browser }) => {
  dropTemplates();
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  try {
    const made = `select id from invoice_quote where customer_name like '${CUSTOMER}%'`;
    psql(`delete from invoice_quoteline where quote_id in (${made}); delete from invoice_quote where id in (${made})`);
    cleanInvoices();
  } finally {
    dropTemplates();
  }
});

const templatesOf = async (context: BrowserContext) => (await api<{ templates: TemplateRow[] }>(context, A, 'GET', '/invoice/templates')).data.templates;
const tid = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=${id}]`);
const wide = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= 1200;

async function newSheet(page: Page, kind: 'quote' | 'invoice'): Promise<Locator> {
  await page.goto(`${A}/invoice/${kind}s/new`);
  await expect(tid(page, `${kind}-sheet-paper`)).toBeVisible();
  return shown(page);
}

/** «⋮ › Save as template» opens the window. */
async function saveAsTemplate(page: Page): Promise<Locator> {
  if (await compactBar(page)) await pressBarAction(page, 'sheet-template-keep');
  else await pickInMenu(page, tid(page, 'sheet-more'), 'sheet-template-menu', 'keep');
  const dialog = openDialog(page, 'invoice-template-form');
  await expect(dialog.locator('[data-testid=invoice-template-name]')).toBeVisible();
  return dialog;
}

/** Another template, where each size has it: the bar's button, the sheet's «⋮», or the bar's «⋮». */
async function chooseTemplate(page: Page, name: string): Promise<void> {
  if (await compactBar(page)) await pressBarAction(page, 'sheet-template');
  else await tid(page, wide(page) ? 'sheet-template' : 'sheet-more').click();
  const item = page.locator('[data-testid=sheet-template-menu]:visible ion-item', { hasText: name });
  await expect(item).toBeVisible();
  await item.click();
  await expect(item).toBeHidden();
}

/** The sheet shows this look: its title and its total in `color`, and its logo or none. */
async function showsLook(sheet: Locator, color: string, logo: boolean): Promise<void> {
  await expect(sheet.locator('[data-testid=sheet-heading]')).toHaveCSS('color', color);
  await expect(sheet.locator('.sheet-totals__total .sheet-totals__n').first()).toHaveCSS('color', color);
  const image = sheet.locator('[data-testid=sheet-logo]');
  if (!logo) return expect(image).toHaveCount(0);
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
}

async function fitting(page: Page, name: string): Promise<void> {
  expect(await horizontalOverflow(page), `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-INVOICE-F39-${name}`);
}

/** How many images the PDF of the open quote paints and the colours it fills with. */
async function printed(page: Page): Promise<{ images: number; colors: string[] }> {
  const download = page.waitForEvent('download');
  await pressBarAction(page, 'quote-sheet-pdf');
  const document = await getDocument({ data: new Uint8Array(readFileSync((await (await download).path()) as string)) }).promise;
  const { fnArray, argsArray } = await (await document.getPage(1)).getOperatorList();
  const fills = fnArray.flatMap((fn, index) => (fn === OPS.setFillRGBColor ? [String(argsArray[index][0])] : []));
  return { images: fnArray.filter((fn) => fn === OPS.paintImageXObject).length, colors: [...new Set(fills)] };
}

for (const size of THREE_SIZES) {
  test(`INVOICE-F39 at ${size.label}: a sheet saved as a template, the documents born from it and another one chosen`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');

    // Without any template the sheet is the usual one, and the first one is saved from what is written on it.
    let sheet = await newSheet(page, 'quote');
    await expect(tid(page, 'sheet-template')).toHaveCount(0);
    await fitting(page, `quote-without-${size.label}`);
    await pickInMenu(page, sheet.locator('[data-testid=sheet-insert-before-start]'), 'sheet-insert-before-start-menu', 'text');
    await sheet.locator('[data-testid=sheet-block-2-title]').fill('Scope');
    await sheet.locator('[data-testid=sheet-block-2-body]').fill('Materials not included');
    await pickInMenu(page, sheet.locator('[data-testid=sheet-insert-after-start]'), 'sheet-insert-after-start-menu', 'footnote');
    await sheet.locator('[data-testid=sheet-footnote]').fill('Half in advance');
    let dialog = await saveAsTemplate(page);
    await dialog.locator('[data-testid=invoice-template-name] input').fill(REFORMS);
    await dialog.locator('[data-testid=invoice-template-color] input').fill('#AA3300');
    await dialog.locator('[data-testid=template-logo-file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await testImage(page, { width: 900, height: 200 }) });
    await expect(dialog.locator('[data-testid=template-logo-image]')).toBeVisible();
    await fitting(page, `window-${size.label}`);
    await dialog.locator('[data-testid=invoice-template-form-submit]').click();
    await expect(dialog).toBeHidden();
    await showsLook(sheet, RED, true);
    expect(await templatesOf(page.context())).toEqual([expect.objectContaining({ name: REFORMS, is_default: true, own_logo: true })]);

    // The next quote starts with its texts and its look; saved, it keeps it.
    sheet = await newSheet(page, 'quote');
    await expect(sheet.locator('[data-testid=sheet-block-1-title]')).toHaveValue('Scope');
    await expect(sheet.locator('[data-testid=sheet-block-1-body]')).toHaveValue('Materials not included');
    await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveValue('Half in advance');
    await showsLook(sheet, RED, true);
    await fitting(page, `quote-with-${size.label}`);
    await sheet.locator('[data-testid=sheet-customer-name]').fill(`${CUSTOMER} ${size.label}`);
    await sheet.locator('[data-testid=sheet-row-1-description]').fill('Work');
    await sheet.locator('[data-testid=sheet-row-1-price]').fill('40');
    await sheet.locator('[data-testid=sheet-row-1-rate]').fill('21');
    await tid(page, 'quote-sheet-save').click();
    await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
    await expect(tid(page, 'quote-sheet-status')).toHaveText('Draft');
    const id = page.url().split('/').at(-1) ?? '';
    const saved = async () => (await api<{ template: { name: string } | null; notes: string }>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${id}`)).data;
    expect(await saved()).toMatchObject({ template: { name: REFORMS }, notes: 'Half in advance' });
    const withLogo = await printed(page);
    expect(withLogo.images).toBe(1);
    expect(withLogo.colors).toContain('#aa3300');

    // Another one, chosen where this size has it: only the logo and the colour change.
    expect((await api(page.context(), A, 'POST', '/invoice/templates', { name: WEDDINGS, color: '#225588', notes: 'Other' })).status).toBe(201);
    await chooseTemplate(page, WEDDINGS);
    await showsLook(shown(page), BLUE, false);
    await expect(tid(page, 'sheet-block-1-title')).toHaveValue('Scope');
    await expect(tid(page, 'sheet-footnote')).toHaveValue('Half in advance');
    await fitting(page, `quote-changed-${size.label}`);
    await tid(page, 'quote-sheet-save').click();
    await expect.poll(async () => (await saved()).template?.name).toBe(WEDDINGS);
    expect((await saved()).notes).toBe('Half in advance');
    const plain = await printed(page);
    expect([plain.images, plain.colors.includes('#225588')]).toEqual([0, true]);

    // A manual invoice starts from it too, and its A4 shows the same look.
    sheet = await newSheet(page, 'invoice');
    await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveValue('Half in advance');
    await showsLook(sheet, RED, true);
    await fitting(page, `invoice-with-${size.label}`);
    await fillCompanyInvoice(sheet, `${CUSTOMER} ${size.label}`, 'Course');
    await issueSheet(page);
    await expect(a4(page).locator('.doc-title')).toHaveCSS('color', RED);
    await expect(a4(page)).toContainText('Half in advance');

    // Removed in its window, the next quote starts blank again.
    await newSheet(page, 'quote');
    dialog = await saveAsTemplate(page);
    await dialog.locator('[data-testid=invoice-template-target]').click();
    await page.locator('ion-popover ion-item', { hasText: REFORMS }).click();
    await expect(dialog.locator('[data-testid=invoice-template-name] input')).toHaveValue(REFORMS);
    await fitting(page, `window-change-${size.label}`);
    await dialog.locator('[data-testid=invoice-template-remove]').click();
    const question = page.locator('ion-modal').filter({ hasText: `Remove the template ${REFORMS}?` }).last();
    await question.locator('.ep-form-modal__submit').click();
    await expect(dialog).toBeHidden();
    expect((await templatesOf(page.context())).map((row) => row.name)).toEqual([WEDDINGS]);
    sheet = await newSheet(page, 'quote');
    await expect(sheet.locator('[data-testid=sheet-footnote]')).toHaveCount(0);
    expect((await api(page.context(), A, 'POST', '/invoice/templates/delete', { template_id: (await templatesOf(page.context()))[0].id })).status).toBe(200);
  });
}

for (const size of THREE_SIZES) {
  test(`INVOICE-F39 at ${size.label}: a name already corrected stays without its reason when Save stops on a colour that is none`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    await newSheet(page, 'quote');
    const dialog = await saveAsTemplate(page);
    const name = dialog.locator('[data-testid=invoice-template-name]');
    const banner = dialog.locator('[data-testid=invoice-template-form-error]');
    const submit = dialog.locator('[data-testid=invoice-template-form-submit]');
    await submit.click();
    await expect(name).toContainText('This field is required.');
    await expect(banner).toBeVisible();
    await name.locator('input').pressSequentially(WEDDINGS);
    await expect(name).not.toContainText('This field is required.');
    await expect(banner).toBeHidden();
    await dialog.locator('[data-testid=invoice-template-color] input').fill('#12');
    await submit.click();
    await expect(dialog.locator('[data-testid=invoice-template-color]')).toContainText('#1A73E8');
    await expect(name).not.toContainText('This field is required.');
    await expect(name).not.toHaveClass(/ion-invalid/);
    await expect(banner).toBeHidden();
    await fitting(page, `window-colour-stopped-${size.label}`);
  });
}

test('INVOICE-F39: what the server refuses is said under its field, and an employee only chooses', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  expect((await api(page.context(), A, 'POST', '/invoice/templates', { name: REFORMS, color: '#aa3300', is_default: true })).status).toBe(201);
  await newSheet(page, 'quote');
  const dialog = await saveAsTemplate(page);
  const submit = dialog.locator('[data-testid=invoice-template-form-submit]');
  await submit.click();
  await expect(dialog.locator('[data-testid=invoice-template-name]')).toContainText('This field is required.');
  await dialog.locator('[data-testid=invoice-template-name] input').fill(REFORMS.toUpperCase());
  await afterADoubleTap(page);
  await submit.click();
  await expect(dialog.locator('[data-testid=invoice-template-name]')).toContainText('There is already a template with that name.');
  await dialog.locator('[data-testid=invoice-template-name] input').fill(WEDDINGS);
  await dialog.locator('[data-testid=invoice-template-color] input').fill('#zz');
  await afterADoubleTap(page);
  await submit.click();
  await expect(dialog.locator('[data-testid=invoice-template-color]')).toContainText('#1A73E8');
  await dialog.locator('[data-testid=invoice-template-color] input').fill('#225588');
  // The browser takes it for a picture by its type; the server reads it and it is none.
  const logo = dialog.locator('[data-testid=template-logo-file]');
  await logo.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await submit.click();
  await expect(dialog.locator('[data-testid=template-logo-refused]')).toHaveText('This file is not a PNG image.');
  await fitting(page, 'window-refused-1440');
  await logo.setInputFiles({ name: 'heavy.png', mimeType: 'image/png', buffer: Buffer.alloc(6 * 1024 * 1024) });
  await expect(dialog.locator('[data-testid=template-logo-error]')).toContainText('5');
  await logo.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await testImage(page, { width: 300, height: 300 }) });
  await submit.click();
  await expect(dialog).toBeHidden();
  expect(await templatesOf(page.context())).toEqual([
    expect.objectContaining({ name: WEDDINGS, is_default: false, own_logo: true }),
    expect.objectContaining({ name: REFORMS, is_default: true }),
  ]);

  const context = await browser.newContext({ baseURL: A });
  const employee = await context.newPage();
  await employee.setViewportSize({ width: 1440, height: 900 });
  await login(employee, A, '/invoice/quotes', EMPLOYEE);
  await newSheet(employee, 'quote');
  await expect(tid(employee, 'sheet-more')).toHaveCount(0);
  await chooseTemplate(employee, WEDDINGS);
  await showsLook(shown(employee), BLUE, true);
  await context.close();
});

test('INVOICE-F39 on an Android tablet: the logo from «Photos» stays in the window with its name, asking nothing', async ({ browser }) => {
  const context = await androidTablet(browser);
  const page = await context.newPage();
  try {
    await login(page, A, '/invoice/quotes');
    await newSheet(page, 'quote');
    const dialog = await saveAsTemplate(page);
    await dialog.locator('[data-testid=invoice-template-name] input').fill(WEDDINGS);
    const address = page.url();
    await dialog.locator('[data-testid=template-logo-choose]').tap();
    const sheet = page.locator('ion-modal[data-testid="template-logo-file-sheet"]:not(.overlay-hidden)');
    await expect(sheet).toBeVisible();
    expect(new URL(page.url()).searchParams.get('attach')).toBe('1');

    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), sheet.locator('[data-testid=template-logo-file-option-photos]').tap()]);
    await chooser.setFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await testImage(page, { width: 300, height: 300 }) });

    await expect.poll(() => new URL(page.url()).searchParams.get('attach')).toBeNull();
    await noQuestion(page);
    await expect(dialog).toBeVisible();
    expect(page.url()).toBe(address);
    await expect(dialog.locator('[data-testid=invoice-template-name] input')).toHaveValue(WEDDINGS);
    await expect(dialog.locator('[data-testid=template-logo-image]')).toBeVisible();
  } finally {
    await context.close();
  }
});
