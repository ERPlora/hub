// Every form and window of Products and inventory, in English and in Spanish, at 375×667, 820×1180 and 1440×900: empty,
// filled and refused by the server, with three custom fields of the business on the products (a required text, a yes or
// no and a choice). With `INVENTORY_FORM_SHOTS` set to a folder, each capture, the fields of each form, what each save
// kept and the messages of each refusal go there too, to be compared between two versions of the forms. Every value
// typed is fixed, so two runs paint the same.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { cleanInventory, createCategory, createProduct, dialog, GENERIC, pick, pickCombo, productsReady, searchProducts } from './inventory-helpers';
import { importInto } from './list-tools-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { dismissToasts } from './toast-helpers';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;

const SHOTS = process.env.INVENTORY_FORM_SHOTS;
type Language = 'en' | 'es';
const DECIMAL = { en: '.', es: ',' } as const;
const OWN = { note: 'e2e.Photo nota', checked: 'e2e.Photo revisado', zone: 'e2e.Photo zona' } as const;
const TAKEN = { sku: 'E2E-PHOTO-TAKEN', ean13: '8412345678905' };
const CATEGORY = 'E2E Photo drinks';
const TAX = /(Product — generic|Producto — general)/;

function forget(): void {
  cleanInventory();
  psql(`delete from base_customfield where entity = 'inventory.product' and name like 'e2e.Photo%'`);
}

test.beforeEach(forget);
test.afterAll(forget);

async function speaking(context: BrowserContext, language: Language): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
}

/** Signed in on `path` in `language`, with what `before` makes through the API already there. */
async function signedIn(page: Page, context: BrowserContext, language: Language, path: string, before?: () => Promise<unknown>): Promise<void> {
  await login(page, A, path);
  await speaking(context, language);
  await before?.();
  await page.goto(`${A}${path}`);
}

function keep(name: string, data: unknown): void {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

/** The screen at each size, still, as `<name>-<width>`, without the toast of the last save; with `focus`, scrolled
 *  first until it is in view. */
async function threeSizes(page: Page, name: string, focus?: Locator): Promise<void> {
  await dismissToasts(page);
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    if (focus) await focus.scrollIntoViewIfNeeded();
    await capture(page, `${name}-${size.label}`);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      copyFileSync(shot(`${name}-${size.label}`), join(SHOTS, `${name}-${size.label}.png`));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The controls of a form in the order it shows them: the name each one goes by, its label, its placeholder, its
 *  helper, its longest text and whether it can change. */
async function fieldsOf(form: Locator): Promise<Array<Record<string, string | null>>> {
  return form.locator('ion-input, ion-select, ion-toggle, ion-checkbox, ion-textarea, ion-segment').evaluateAll((controls) =>
    controls
      .filter((control) => !control.closest('ion-popover'))
      .map((control) => {
        const one = control as HTMLElement & Record<string, unknown>;
        const said = (key: string) => (one[key] === undefined || one[key] === null ? null : String(one[key]));
        return {
          control: control.tagName.toLowerCase() === 'ion-checkbox' ? 'ion-toggle' : control.tagName.toLowerCase(),
          name: control.getAttribute('name'),
          label: said('label') ?? (control.textContent?.trim() || null),
          placeholder: said('placeholder'),
          helper: said('helperText'),
          maxlength: said('maxlength'),
          disabled: said('disabled'),
        };
      }),
  );
}

const refusals = (form: Locator): Promise<string[]> => form.locator('.error-text, [role=alert]').allInnerTexts();
const inputOf = (scope: Locator, testid: string): Locator => scope.locator(`[data-testid="${testid}"]`).locator('input, textarea').first();

async function opened(page: Page, testid: string, submits = true): Promise<Locator> {
  const shownDialog = dialog(page, testid);
  await expect(shownDialog).toBeVisible();
  if (submits) await expect(shownDialog.locator(`[data-testid=${testid}-submit]`)).toBeVisible();
  return shownDialog;
}

const submit = (form: Locator, testid: string): Promise<void> => form.locator(`[data-testid=${testid}-submit]`).click();

/** The three custom fields of the products, made through the API; their ids by what each is. */
async function ownFields(context: BrowserContext): Promise<Record<keyof typeof OWN, string>> {
  const made = async (body: Record<string, unknown>): Promise<string> => {
    const res = await api<{ id: string }>(context, A, 'POST', '/custom-fields', { entity: 'inventory.product', ...body });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
    return res.data.id;
  };
  return {
    note: await made({ name: OWN.note, field_type: 'text', is_required: true, sort_order: 1 }),
    checked: await made({ name: OWN.checked, field_type: 'boolean', sort_order: 2 }),
    zone: await made({ name: OWN.zone, field_type: 'select', options: ['Norte', 'Sur'], sort_order: 3 }),
  };
}

/** A control of a custom field by its id, whatever prefix its hook has. */
const ownControl = (form: Locator, id: string): Locator => form.locator(`[data-testid$="${id}"]`).first();

/** What the server keeps of the product `sku`, without what changes from one run to the next. */
async function keptProduct(context: BrowserContext, sku: string): Promise<Record<string, unknown>> {
  const res = await api<Record<string, unknown>>(context, A, 'GET', `/inventory/products/detail?product=${encodeURIComponent(sku)}`);
  expect(res.status).toBe(200);
  const own = ((res.data.custom_fields ?? []) as { name: string; value: string }[]).map(({ name, value }) => ({ name, value }));
  const moving = { id: undefined, created_at: undefined, updated_at: undefined, category_ids: undefined, image_url: undefined };
  return { ...res.data, ...moving, custom_fields: own };
}

async function keptCategory(context: BrowserContext, name: string): Promise<unknown[]> {
  const res = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/inventory/categories?search=${encodeURIComponent(name)}`);
  return res.data.rows.map((row) => ({ ...row, id: undefined, created_at: undefined, updated_at: undefined, order: undefined }));
}

const categoriesReady = (page: Page) =>
  shown(page).locator('[data-testid=inventory-categories-row], [data-testid=inventory-categories-empty]').first().waitFor();

function csvFile(name: string, lines: string[]): string {
  const path = join(tmpdir(), `${name}-${Date.now()}.csv`);
  writeFileSync(path, `${lines.join('\r\n')}\r\n`, 'utf8');
  return path;
}

for (const language of ['en', 'es'] as const) {
  test(`inventory-forms — ${language}: a category new and edited, empty, filled, saved and refused, and the sort window`, async ({
    page,
    context,
  }) => {
    await signedIn(page, context, language, '/inventory/categories', () => createCategory(context, `${CATEGORY} two`, 900_001));
    await categoriesReady(page);
    await shown(page).locator('[data-testid=inventory-categories-add]').click();
    let form = await opened(page, 'inventory-category-form');
    keep(`category-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `category-new-empty-${language}`);

    await inputOf(form, 'inventory-category-name').fill(CATEGORY);
    await inputOf(form, 'inventory-category-slug').fill('e2e-photo-drinks');
    await pickCombo(page, form.locator('[data-testid=inventory-category-tax]'), 'generic', TAX);
    await threeSizes(page, `category-new-filled-${language}`);
    await submit(form, 'inventory-category-form');
    await expect(form).toBeHidden();
    keep(`category-new-saved-${language}`, await keptCategory(context, CATEGORY));

    await shown(page).locator('[data-testid=inventory-categories-add]').click();
    form = await opened(page, 'inventory-category-form');
    await inputOf(form, 'inventory-category-name').fill(`${CATEGORY} refused`);
    await inputOf(form, 'inventory-category-slug').fill('Bad Slug');
    await submit(form, 'inventory-category-form');
    await expect(form.locator('[data-testid=inventory-category-slug] .error-text')).not.toBeEmpty();
    keep(`category-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `category-new-refused-${language}`);
    await form.locator('[data-testid=inventory-category-form-cancel]').click();
    const discard = page.locator('ion-alert button', { hasText: /Discard changes|Descartar cambios/ });
    if (await discard.isVisible()) await discard.click();
    await expect(form).toBeHidden();

    const made = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/inventory/categories?search=${encodeURIComponent(CATEGORY)}&sort=name`);
    const id = made.data.rows[0].id;
    await shown(page).locator('[data-testid=inventory-categories-search] input').fill(CATEGORY);
    await rowAction(page, 'inventory-categories', id, 'edit');
    form = await opened(page, 'inventory-category-form');
    keep(`category-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `category-edit-filled-${language}`);
    await inputOf(form, 'inventory-category-name').fill(`${CATEGORY} edited`);
    await submit(form, 'inventory-category-form');
    await expect(form).toBeHidden();
    keep(`category-edit-saved-${language}`, await keptCategory(context, `${CATEGORY} edited`));

    await shown(page).locator('[data-testid=inventory-categories-search] input').fill(CATEGORY);
    await rowAction(page, 'inventory-categories', id, 'edit');
    form = await opened(page, 'inventory-category-form');
    await inputOf(form, 'inventory-category-slug').fill('Bad Slug');
    await submit(form, 'inventory-category-form');
    await expect(form.locator('[data-testid=inventory-category-slug] .error-text')).not.toBeEmpty();
    keep(`category-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `category-edit-refused-${language}`);
    await form.locator('[data-testid=inventory-category-form-cancel]').click();
    if (await discard.isVisible()) await discard.click();
    await expect(form).toBeHidden();

    await shown(page).locator('[data-testid=inventory-categories-search] input').fill('');
    await shown(page).locator('[data-testid=inventory-categories-reorder]').click();
    const reorder = await opened(page, 'inventory-category-reorder');
    await expect(reorder.locator('[data-testid^=inventory-category-reorder-strip-row-]').first()).toBeVisible();
    await threeSizes(page, `category-reorder-${language}`);
  });

  test(`inventory-forms — ${language}: a product new and edited, empty, filled, saved and refused, with its custom fields, and its sheet`, async ({
    page,
    context,
  }) => {
    let own = { note: '', checked: '', zone: '' };
    await signedIn(page, context, language, '/inventory/products', async () => {
      own = await ownFields(context);
      await createCategory(context, CATEGORY, 900_000);
      await createProduct(context, { name: 'E2E Photo taken', ...TAKEN, field_values: [{ field_id: own.note, value: 'Nota' }] });
    });
    await productsReady(page);
    await shown(page).locator('[data-testid=inventory-products-add]').click();
    let form = await opened(page, 'inventory-product-form');
    await expect(ownControl(form, own.note)).toBeVisible();
    keep(`product-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `product-new-empty-${language}`);
    await threeSizes(page, `product-new-empty-end-${language}`, ownControl(form, own.zone));

    const sku = 'E2E-PHOTO-1';
    await inputOf(form, 'inventory-product-name').fill('E2E Photo coffee');
    await inputOf(form, 'inventory-product-sku').fill(sku);
    await inputOf(form, 'inventory-product-price').fill(`2${DECIMAL[language]}20`);
    await inputOf(form, 'inventory-product-cost').fill(`0${DECIMAL[language]}80`);
    await inputOf(form, 'inventory-product-initial-stock').fill('12');
    await inputOf(form, 'inventory-product-threshold').fill('3');
    await inputOf(form, 'inventory-product-ean13').fill('4006381333931');
    await inputOf(form, 'inventory-product-description').fill('A coffee of the photos');
    await form.locator('[data-testid=inventory-product-track-stock]').click();
    await pickCombo(page, form.locator('[data-testid=inventory-product-tax]'), 'generic', TAX);
    await pickCombo(page, form.locator('[data-testid=inventory-product-categories]'), 'Photo', CATEGORY);
    await ownControl(form, own.note).locator('input').fill('Primera compra');
    await ownControl(form, own.checked).click();
    await pick(page, ownControl(form, own.zone), 'Norte');
    await threeSizes(page, `product-new-filled-${language}`);
    await threeSizes(page, `product-new-filled-end-${language}`, ownControl(form, own.zone));
    await submit(form, 'inventory-product-form');
    await expect(form).toBeHidden();
    keep(`product-new-saved-${language}`, await keptProduct(context, sku));

    await shown(page).locator('[data-testid=inventory-products-add]').click();
    form = await opened(page, 'inventory-product-form');
    await inputOf(form, 'inventory-product-name').fill('E2E Photo refused');
    await inputOf(form, 'inventory-product-sku').fill(TAKEN.sku);
    await inputOf(form, 'inventory-product-price').fill('1');
    await pickCombo(page, form.locator('[data-testid=inventory-product-tax]'), 'generic', TAX);
    await submit(form, 'inventory-product-form');
    await expect(form.locator('[data-testid=inventory-product-sku] .error-text')).not.toBeEmpty();
    keep(`product-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `product-new-refused-${language}`, form.locator('[data-testid=inventory-product-sku]'));
    await threeSizes(page, `product-new-refused-end-${language}`, ownControl(form, own.zone));
    await form.locator('[data-testid=inventory-product-form-cancel]').click();
    await page.locator('ion-alert button', { hasText: /Discard changes|Descartar cambios/ }).click();
    await expect(form).toBeHidden();

    const product = await api<{ id: string }>(context, A, 'GET', `/inventory/products/detail?product=${sku}`);
    await searchProducts(page, sku);
    await rowAction(page, 'inventory-products', product.data.id, 'edit');
    form = await opened(page, 'inventory-product-form');
    await expect(ownControl(form, own.note).locator('input')).toHaveValue('Primera compra');
    keep(`product-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `product-edit-filled-${language}`);
    await threeSizes(page, `product-edit-filled-end-${language}`, ownControl(form, own.zone));
    await inputOf(form, 'inventory-product-name').fill('E2E Photo coffee edited');
    await inputOf(form, 'inventory-product-threshold').fill('4');
    await ownControl(form, own.note).locator('input').fill('Segunda compra');
    await submit(form, 'inventory-product-form');
    await expect(form).toBeHidden();
    keep(`product-edit-saved-${language}`, await keptProduct(context, sku));

    await searchProducts(page, sku);
    await rowAction(page, 'inventory-products', product.data.id, 'edit');
    form = await opened(page, 'inventory-product-form');
    await inputOf(form, 'inventory-product-ean13').fill(TAKEN.ean13);
    await submit(form, 'inventory-product-form');
    await expect(form.locator('[data-testid=inventory-product-ean13] .error-text')).not.toBeEmpty();
    keep(`product-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `product-edit-refused-${language}`, form.locator('[data-testid=inventory-product-ean13]'));
    await form.locator('[data-testid=inventory-product-form-cancel]').click();
    await page.locator('ion-alert button', { hasText: /Discard changes|Descartar cambios/ }).click();
    await expect(form).toBeHidden();

    await searchProducts(page, sku);
    await rowAction(page, 'inventory-products', product.data.id, 'detail');
    await opened(page, 'inventory-product-detail', false);
    await threeSizes(page, `product-detail-${language}`);
  });

  test(`inventory-forms — ${language}: receiving, counting and writing off stock, empty, filled, saved and refused`, async ({
    page,
    context,
  }) => {
    const sku = 'E2E-PHOTO-STOCK';
    let flour = { id: '' };
    await signedIn(page, context, language, '/inventory/products', async () => {
      flour = await createProduct(context, { name: 'E2E Photo flour', sku, initial_stock: '5', track_stock: true });
    });
    await productsReady(page);
    const fills = {
      receive: { qty: '3', cost: '2', refusedQty: `0${DECIMAL[language]}5`, reason: '' },
      count: { qty: '6', cost: '', refusedQty: '6', reason: 'E2E photo count' },
      write_off: { qty: '1', cost: '', refusedQty: '99', reason: 'E2E photo breakage' },
    } as const;
    for (const kind of ['receive', 'count', 'write_off'] as const) {
      const fill = fills[kind];
      await searchProducts(page, sku);
      await rowAction(page, 'inventory-products', flour.id, kind === 'write_off' ? 'detail' : kind);
      if (kind === 'write_off') {
        const sheet = await opened(page, 'inventory-product-detail', false);
        await sheet.locator('[data-testid=inventory-product-detail-write-off]').click();
      }
      let form = await opened(page, 'inventory-stock-form');
      keep(`stock-${kind}-fields-${language}`, await fieldsOf(form));
      await threeSizes(page, `stock-${kind}-empty-${language}`);
      await inputOf(form, 'inventory-stock-qty').fill(fill.qty);
      if (fill.cost) await inputOf(form, 'inventory-stock-cost').fill(fill.cost);
      if (fill.reason) await inputOf(form, 'inventory-stock-reason').fill(fill.reason);
      await threeSizes(page, `stock-${kind}-filled-${language}`);
      await submit(form, 'inventory-stock-form');
      await expect(form).toBeHidden();
      const moved = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/inventory/movements?product_id=${flour.id}&limit=1`);
      keep(`stock-${kind}-saved-${language}`, moved.data.rows.map(({ movement_type, qty, reason, unit_cost, stock_after }) => ({ movement_type, qty, reason, unit_cost, stock_after })));

      await searchProducts(page, sku);
      await rowAction(page, 'inventory-products', flour.id, kind === 'write_off' ? 'detail' : kind);
      if (kind === 'write_off') {
        const sheet = await opened(page, 'inventory-product-detail', false);
        await sheet.locator('[data-testid=inventory-product-detail-write-off]').click();
      }
      form = await opened(page, 'inventory-stock-form');
      await inputOf(form, 'inventory-stock-qty').fill(fill.refusedQty);
      if (fill.cost) await inputOf(form, 'inventory-stock-cost').fill(fill.cost);
      if (kind !== 'receive') await inputOf(form, 'inventory-stock-reason').fill(kind === 'count' ? 'ab' : fill.reason);
      await submit(form, 'inventory-stock-form');
      await expect(form.locator('.error-text, [role=alert]').first()).toBeVisible();
      keep(`stock-${kind}-refused-${language}`, await refusals(form));
      await threeSizes(page, `stock-${kind}-refused-${language}`);
      await form.locator('[data-testid=inventory-stock-form-cancel]').click();
      await page.locator('ion-alert button', { hasText: /Discard changes|Descartar cambios/ }).click();
      await expect(form).toBeHidden();
    }
  });

  test(`inventory-forms — ${language}: the settings as they are and refused`, async ({ page, context }) => {
    await signedIn(page, context, language, '/inventory/settings');
    const form = shown(page).locator('[data-testid=inventory-settings-form]');
    await expect(form).toBeVisible();
    keep(`settings-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `settings-filled-${language}`);
    await form.locator('[data-testid=inventory-settings-threshold] input').fill(`2${DECIMAL[language]}5`);
    await shown(page).locator('[data-testid=inventory-settings-save]').click();
    await expect(form.locator('[data-testid=inventory-settings-threshold] .error-text')).not.toBeEmpty();
    keep(`settings-refused-${language}`, await refusals(form));
    await threeSizes(page, `settings-refused-${language}`);
  });

  test(`inventory-forms — ${language}: an import checked, its tax texts asked for and its report`, async ({ page, context }) => {
    await signedIn(page, context, language, '/inventory/products');
    await productsReady(page);
    const text = 'e2e photo wine';
    const file = csvFile('inventory-photo-import', [
      'Nombre;Código;Precio;Stock;IVA',
      `E2E Photo imported coffee;E2E-PHOTO-IMP-1;2,20;3;${GENERIC}`,
      `E2E Photo imported wine;E2E-PHOTO-IMP-2;9,50;6;${text}`,
      `E2E Photo bad price;E2E-PHOTO-IMP-3;abc;1;${GENERIC}`,
    ]);
    await importInto(page, 'inventory-products', file);
    const preview = await opened(page, 'inventory-import-preview');
    await expect(preview.locator('[data-testid=inventory-import-summary]')).toBeVisible();
    keep(`import-preview-fields-${language}`, await fieldsOf(preview));
    await threeSizes(page, `import-preview-${language}`);
    await submit(preview, 'inventory-import-preview');

    const taxes = await opened(page, 'inventory-import-tax');
    keep(`import-tax-fields-${language}`, await fieldsOf(taxes));
    await threeSizes(page, `import-tax-empty-${language}`);
    await submit(taxes, 'inventory-import-tax');
    await expect(taxes.locator('.error-text, [role=alert]').first()).toBeVisible();
    keep(`import-tax-refused-${language}`, await refusals(taxes));
    await threeSizes(page, `import-tax-refused-${language}`);
    await taxes.locator('[data-testid=inventory-import-tax-mode] ion-segment-button', { hasText: /^\s*(Create|Crear)\s*$/ }).click();
    await inputOf(taxes, 'inventory-import-tax-new-key').fill('e2e.inv.photo');
    await inputOf(taxes, 'inventory-import-tax-new-name').fill('E2E photo wine tax');
    keep(`import-tax-create-fields-${language}`, await fieldsOf(taxes));
    await threeSizes(page, `import-tax-filled-${language}`);
    await submit(taxes, 'inventory-import-tax');

    const report = await opened(page, 'inventory-import-report', false);
    await expect(report.locator('[data-testid=inventory-import-report-count-created] ion-note')).toHaveText('2');
    await threeSizes(page, `import-report-${language}`);
  });
}
