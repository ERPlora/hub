// Every form of Customers, in English and in Spanish, at 375×667, 820×1180 and 1440×900: empty, filled and refused by
// the server, with three custom fields of the business on the card (a required text, a yes or no and a choice). With
// `CUSTOMER_FORM_SHOTS` set to a folder, each capture, the fields of each form and what each save kept go there too, to
// be compared between two versions of the forms. Every value typed is fixed, so two runs paint the same.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { cleanUp, createCard, customersReady, inputOf, searchList } from './customer-helpers';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { pickCombo, pickSelect } from './tax-helpers';
import { dismissToasts } from './toast-helpers';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;

const SHOTS = process.env.CUSTOMER_FORM_SHOTS;
const COUNTRY = { en: 'Spain', es: 'España' } as const;
type Language = keyof typeof COUNTRY;

const OWN = { note: 'e2e.Nota', checked: 'e2e.Revisado', zone: 'e2e.Zona' } as const;
const CARD = {
  name: 'e2e.Photo Ana García',
  phone: '699000111',
  email: 'ana.photo@example.com',
  tax_id: 'B12345678',
  company_name: 'Foto SL',
};

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

async function speaking(context: BrowserContext, language: Language): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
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
  return form.locator('ion-input, ion-select, ion-toggle, ion-checkbox, ion-textarea, legend').evaluateAll((controls) =>
    controls
      .filter((control) => !control.closest('ion-popover'))
      .map((control) => {
        const one = control as HTMLElement & Record<string, unknown>;
        const said = (key: string) => (one[key] === undefined || one[key] === null ? null : String(one[key]));
        return {
          control: control.tagName.toLowerCase(),
          name: control.getAttribute('name'),
          label: said('label') ?? (control.textContent?.trim() || null),
          placeholder: said('placeholder'),
          helper: said('helperText'),
          type: said('type'),
          maxlength: said('maxlength'),
          disabled: said('disabled'),
        };
      }),
  );
}

const refusals = (form: Locator): Promise<string[]> => form.locator('.error-text, [role=alert]').allInnerTexts();

async function opened(page: Page, testid: string): Promise<Locator> {
  const dialog = page.locator(`ion-modal[data-testid=${testid}]`);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(`[data-testid=${testid}-submit]`)).toBeVisible();
  return dialog;
}

/** The three custom fields of the cards, made through the API; their ids by what each is. */
async function ownFields(context: BrowserContext): Promise<Record<keyof typeof OWN, string>> {
  const made = async (body: Record<string, unknown>): Promise<string> => {
    const res = await api<{ id: string }>(context, A, 'POST', '/custom-fields', { entity: 'customer.customer', ...body });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
    return res.data.id;
  };
  return {
    note: await made({ name: OWN.note, field_type: 'text', is_required: true, sort_order: 1 }),
    checked: await made({ name: OWN.checked, field_type: 'boolean', sort_order: 2 }),
    zone: await made({ name: OWN.zone, field_type: 'select', options: ['Norte', 'Sur'], sort_order: 3 }),
  };
}

/** What the server keeps of the card `id`, without what changes from one run to the next. */
async function keptCard(context: BrowserContext, id: string): Promise<Record<string, unknown>> {
  const res = await api<Record<string, unknown>>(context, A, 'GET', `/customer/customers/detail?id=${id}`);
  expect(res.status).toBe(200);
  const fields = (res.data.custom_fields as { name: string; value: string }[]).map(({ name, value }) => ({ name, value }));
  return { ...res.data, id: undefined, created_at: undefined, updated_at: undefined, consent_notice: undefined, custom_fields: fields };
}

/** The control of a form by the first of `testids` it has: a field is hooked by its datum's name in one version of the
 *  forms and by a name of its own in another. */
const either = (form: Locator, ...testids: string[]): Locator => form.locator(testids.map((id) => `[data-testid="${id}"]`).join(', ')).first();

async function typeDay(form: Locator, testid: string, day: string, month: string): Promise<void> {
  await inputOf(form, `${testid}-day`).fill(day);
  await inputOf(form, `${testid}-month`).fill(month);
}

for (const language of ['en', 'es'] as const) {
  test(`customer-forms — ${language}: «New customer» empty, filled, saved and refused`, async ({ page, context }) => {
    await login(page, A, '/customer/customers');
    await speaking(context, language);
    await ownFields(context);
    await page.goto(`${A}/customer/customers`);
    await customersReady(page);
    await shown(page).locator('[data-testid=customer-list-add]').click();
    let dialog = await opened(page, 'customer-create');
    keep(`customer-new-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `customer-new-empty-${language}`);

    for (const [field, value] of Object.entries(CARD)) await inputOf(dialog, `customer-form-${field}`).fill(value);
    await dialog.locator('[data-testid=customer-form-more] summary').click();
    await inputOf(dialog, 'customer-form-address').fill('Calle Mayor 1');
    await inputOf(dialog, 'customer-form-city').fill('Madrid');
    await inputOf(dialog, 'customer-form-postal_code').fill('28013');
    await pickCombo(page, dialog, 'customer-form-country', COUNTRY[language], 'ES');
    await typeDay(dialog, 'customer-form-birthday', '12', '3');
    await pickSelect(page, dialog.locator('[data-testid=customer-form-source]'), language === 'en' ? /^Phone$/ : /^Teléfono$/);
    await pickSelect(page, dialog.locator('[data-testid=customer-form-preferred_channel]'), /^WhatsApp$/);
    await dialog.locator('[data-testid=customer-form-notes] textarea').fill('A note of the photos');
    await threeSizes(page, `customer-new-filled-${language}`);
    await threeSizes(page, `customer-new-filled-end-${language}`, dialog.locator('[data-testid=customer-form-notes]'));
    await dialog.locator('[data-testid=customer-create-submit]').click();
    await expect(dialog).toBeHidden();
    const found = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/customer/customers?search=${encodeURIComponent(CARD.name)}`);
    expect(found.data.rows).toHaveLength(1);
    keep(`customer-new-saved-${language}`, await keptCard(context, found.data.rows[0].id));

    await shown(page).locator('[data-testid=customer-list-add]').click();
    dialog = await opened(page, 'customer-create');
    await inputOf(dialog, 'customer-form-name').fill('e2e.Photo refused');
    await inputOf(dialog, 'customer-form-phone').fill('123');
    await dialog.locator('[data-testid=customer-create-submit]').click();
    await expect(dialog.locator('[data-testid=customer-form-phone] .error-text')).not.toBeEmpty();
    keep(`customer-new-refused-${language}`, await refusals(dialog));
    await threeSizes(page, `customer-new-refused-${language}`);
  });

  test(`customer-forms — ${language}: «Edit» of a card filled, saved and refused, with its custom fields`, async ({ page, context }) => {
    await login(page, A, '/customer/customers');
    await speaking(context, language);
    const own = await ownFields(context);
    const card = await createCard(context, { ...CARD, city: 'Madrid', country: 'ES', birthday: '--03-12', notes: 'A note of the photos' });
    const filled = await api(context, A, 'POST', '/customer/customers/update', {
      id: card.id,
      field_values: [
        { field_id: own.note, value: 'Primera visita' },
        { field_id: own.checked, value: 'true' },
        { field_id: own.zone, value: 'Norte' },
      ],
    });
    expect(filled.status, JSON.stringify(filled.data)).toBe(200);
    await page.goto(`${A}/customer/customers/${card.id}`);
    await expect(shown(page).locator('[data-testid=customer-facts]')).toBeVisible();
    await shown(page).locator('[data-testid=customer-detail-edit]').click();
    let form = shown(page).locator('[data-testid=customer-edit-form]');
    // The custom text by its field's id, whichever prefix its control's hook has.
    const ownBlock = form.locator(`ion-input[data-testid$="${own.note}"]`);
    await expect(ownBlock).toBeVisible();
    keep(`customer-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `customer-edit-filled-${language}`);
    await threeSizes(page, `customer-edit-filled-own-${language}`, ownBlock);

    await inputOf(form, 'customer-form-name').fill('e2e.Photo Ana García Edited');
    await inputOf(form, 'customer-form-city').fill('Sevilla');
    await ownBlock.locator('input').fill('Segunda visita');
    await form.locator('[data-testid=customer-edit-save]').click();
    await expect(form).toBeHidden();
    keep(`customer-edit-saved-${language}`, await keptCard(context, card.id));

    await shown(page).locator('[data-testid=customer-detail-edit]').click();
    form = shown(page).locator('[data-testid=customer-edit-form]');
    await inputOf(form, 'customer-form-phone').fill('123');
    await ownBlock.locator('input').fill('');
    await form.locator('[data-testid=customer-edit-save]').click();
    await expect(form.locator('[data-testid=customer-form-phone] .error-text')).not.toBeEmpty();
    keep(`customer-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `customer-edit-refused-${language}`, form.locator('[data-testid=customer-form-phone]'));
    await threeSizes(page, `customer-edit-refused-own-${language}`, ownBlock);
  });

  for (const kind of ['group', 'tag'] as const) {
    const list = `customer-${kind}s`;
    const dialogId = `customer-${kind}-form`;
    const name = `e2e.Photo ${kind}`;

    test(`customer-forms — ${language}: «New ${kind}» empty, filled, saved and refused`, async ({ page, context }) => {
      await login(page, A, `/customer/${kind}s`);
      await speaking(context, language);
      await page.goto(`${A}/customer/${kind}s`);
      await expect(shown(page).locator(`[data-testid=${list}-row], [data-testid=${list}-empty]`).first()).toBeVisible();
      await shown(page).locator(`[data-testid=${list}-add]`).click();
      let dialog = await opened(page, dialogId);
      keep(`${kind}-new-fields-${language}`, await fieldsOf(dialog));
      await threeSizes(page, `${kind}-new-empty-${language}`);

      await inputOf(dialog, `${dialogId}-name`).fill(name);
      if (kind === 'group') {
        await dialog.locator(`[data-testid=${dialogId}-description]`).locator('input, textarea').fill('The customers of the photos');
        await either(dialog, `${dialogId}-order`, `${dialogId}-sort_order`).locator('input').fill('5');
      } else {
        await pickSelect(page, dialog.locator(`[data-testid=${dialogId}-color]`), language === 'en' ? /^Green$/ : /^Verde$/);
      }
      await threeSizes(page, `${kind}-new-filled-${language}`);
      await dialog.locator(`[data-testid=${dialogId}-submit]`).click();
      await expect(dialog).toBeHidden();
      const saved = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/customer/${kind}s?search=${encodeURIComponent(name)}`);
      keep(`${kind}-new-saved-${language}`, saved.data.rows.map((row) => ({ ...row, id: undefined })));

      await shown(page).locator(`[data-testid=${list}-add]`).click();
      dialog = await opened(page, dialogId);
      await inputOf(dialog, `${dialogId}-name`).fill(name);
      await dialog.locator(`[data-testid=${dialogId}-submit]`).click();
      await expect(dialog.locator(`[data-testid=${dialogId}-name] .error-text`)).not.toBeEmpty();
      keep(`${kind}-new-refused-${language}`, await refusals(dialog));
      await threeSizes(page, `${kind}-new-refused-${language}`);
    });

    test(`customer-forms — ${language}: «Edit ${kind}» filled, saved and refused`, async ({ page, context }) => {
      await login(page, A, `/customer/${kind}s`);
      await speaking(context, language);
      const body = kind === 'group' ? { name, description: 'The customers of the photos', sort_order: 5 } : { name, color: 'success' };
      const made = await api<{ id: string }>(context, A, 'POST', `/customer/${kind}s`, body);
      expect(made.status).toBe(201);
      const other = await api(context, A, 'POST', `/customer/${kind}s`, { name: `${name} taken` });
      expect(other.status).toBe(201);
      await page.goto(`${A}/customer/${kind}s`);
      await searchList(page, list, name);
      await rowAction(page, list, made.data.id, 'edit');
      let dialog = await opened(page, dialogId);
      keep(`${kind}-edit-fields-${language}`, await fieldsOf(dialog));
      await threeSizes(page, `${kind}-edit-filled-${language}`);

      await inputOf(dialog, `${dialogId}-name`).fill(`${name} edited`);
      await either(dialog, `${dialogId}-active`, `${dialogId}-is_active`).click();
      await dialog.locator(`[data-testid=${dialogId}-submit]`).click();
      await expect(dialog).toBeHidden();
      const saved = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/customer/${kind}s?search=${encodeURIComponent(`${name} edited`)}`);
      keep(`${kind}-edit-saved-${language}`, saved.data.rows.map((row) => ({ ...row, id: undefined })));

      await searchList(page, list, name);
      await rowAction(page, list, made.data.id, 'edit');
      dialog = await opened(page, dialogId);
      await inputOf(dialog, `${dialogId}-name`).fill(`${name} taken`);
      await either(dialog, `${dialogId}-active`, `${dialogId}-is_active`).click();
      await dialog.locator(`[data-testid=${dialogId}-submit]`).click();
      await expect(dialog.locator(`[data-testid=${dialogId}-name] .error-text`)).not.toBeEmpty();
      keep(`${kind}-edit-refused-${language}`, await refusals(dialog));
      await threeSizes(page, `${kind}-edit-refused-${language}`);
    });
  }
}
