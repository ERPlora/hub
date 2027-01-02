// What the business's own fields do on the records of an app that takes them, the same in every app: they are filled in
// on the record's form, found by the list's search and narrowed by its filters, and they are there when the form opens
// again. The form's block is seen at the three sizes. The fields are made through the API and named «E2E …».
import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { openFilters } from './list-tools-helpers';
import { horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';

const DESK = { width: 1440, height: 900 };

export interface OwnFieldsOn {
  /** The records, as a field names them: `inventory.product`. */
  entity: string;
  /** The hook prefix of their list's table. */
  table: string;
  /** The hook of their form, and the prefix of the hooks of its fields. */
  form: string;
  prefix: string;
  record: { id: string; name: string };
}

interface Fields {
  note: string;
  checked: string;
}

export function dropOwnFields(entity: string): void {
  psql(`delete from base_customfield where entity = '${entity}' and name like 'E2E %'`);
}

/** A field of the records of `entity`, made through the API; its id. */
export async function makeField(context: BrowserContext, entity: string, name: string, field_type: string): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'POST', '/custom-fields', { entity, name, field_type });
  expect(res.status, JSON.stringify(res.data)).toBe(201);
  return res.data.id;
}

async function makeFields(context: BrowserContext, entity: string): Promise<Fields> {
  return { note: await makeField(context, entity, 'E2E Nota', 'text'), checked: await makeField(context, entity, 'E2E Revisado', 'boolean') };
}

const rowsOf = (page: Page, table: string): Locator => shown(page).locator(`[data-testid=${table}-row]`);

async function searched(page: Page, table: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-search] input`).fill(text);
}

/** The form of the record, open from its row. */
async function opened(page: Page, on: OwnFieldsOn): Promise<Locator> {
  await rowAction(page, on.table, on.record.id, 'edit');
  const form = page.locator(`ion-modal[data-testid=${on.form}]`);
  await expect(form.locator(`[data-testid=${on.prefix}-custom-fields]`)).toBeVisible();
  await settled(page);
  return form;
}

/** Applies the yes or no filter by `field` as `option`. */
async function narrowed(page: Page, table: string, field: string, option: string): Promise<void> {
  await openFilters(page, table);
  const panel = shown(page).locator(`[data-testid=${table}-filters-panel]`);
  await panel.locator(`[data-testid="${table}-filter-field:${field}"]`).click();
  await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: new RegExp(`^\\s*${option}\\s*$`) }).click();
  await page.locator('ion-popover.select-popover').waitFor({ state: 'detached' });
  await panel.locator(`[data-testid=${table}-filters-apply]`).click();
  await expect(panel).toBeHidden();
  await afterADoubleTap(page);
}

/** The control of the custom field `id` in `form`: hooked by the field's id in the shared custom fields block, and by the
 *  name the server refuses it under (`field_values.<id>`) in a form painted from its model. */
const ownControl = (form: Locator, prefix: string, id: string): Locator =>
  form.locator(`[data-testid="${prefix}-field-${id}"], [data-testid="${prefix}-field_values.${id}"]`).first();

export async function ownFieldsJourney(page: Page, context: BrowserContext, on: OwnFieldsOn): Promise<void> {
  const word = `Clave${Date.now().toString(36)}`;
  const { note, checked } = await makeFields(context, on.entity);
  await page.setViewportSize(DESK);
  await searched(page, on.table, on.record.name);
  await expect(rowsOf(page, on.table)).toHaveCount(1);

  let form = await opened(page, on);
  await ownControl(form, on.prefix, note).locator('input').fill(word);
  await ownControl(form, on.prefix, checked).click();
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await scrolledTo(ownControl(form, on.prefix, checked));
    await settled(page);
    expect(await horizontalOverflow(page), `${size.width}`).toBe(0);
    await capture(page, `${on.prefix}-custom-fields-${size.width}x${size.height}`);
  }
  await page.setViewportSize(DESK);
  await form.locator(`[data-testid=${on.form}-submit]`).click();
  await expect(form).toBeHidden();

  await searched(page, on.table, word.toLowerCase());
  await expect(rowsOf(page, on.table)).toHaveCount(1);
  await expect(rowsOf(page, on.table)).toContainText(on.record.name);
  await narrowed(page, on.table, checked, 'No');
  await expect(rowsOf(page, on.table)).toHaveCount(0);
  await narrowed(page, on.table, checked, 'Sí');
  await expect(rowsOf(page, on.table)).toHaveCount(1);

  form = await opened(page, on);
  await expect(ownControl(form, on.prefix, note).locator('input')).toHaveValue(word);
  await form.locator(`[data-testid=${on.form}-cancel]`).click();
  await expect(form).toBeHidden();
}
