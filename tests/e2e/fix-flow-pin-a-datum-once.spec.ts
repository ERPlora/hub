// flow: FLOW-F37
// «Fix a datum» of «Ask the assistant» offers each datum of each tool once and by its own name: a record a tool takes
// by its id or by its words (the customer of «Cancel an appointment», the services and the professional of «Look for
// free times») is one entry, named by its words, checked over the whole catalog of this business and on the screen, in
// Spanish, at the three sizes. Inserting the id a step before found keeps the customer by their id, still read as
// «Cliente»; writing a name keeps it by the words. Nothing is saved.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { unsetFields } from '../../apps/flow/frontend/lib/twins';
import { expectInWords, lookUp, newAutomationIn, withAppsOn } from './flow-helpers';
import { pick } from './task-helpers';

const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];
const SLOTS = 'appointment.availability.slots';
const CANCEL = 'appointment.appointment.cancel';

interface Datum {
  name: string;
  required: boolean;
  by_id?: string | null;
}
interface Catalog {
  actions: { name: string; assistant: boolean; fields: Datum[] }[];
}

/** `<tool>: <datum>` of each tool of the assistant in `catalog` that `offered` gives a record of twice, by its id and
 *  by its words. */
function beside(catalog: Catalog, offered: (fields: Datum[]) => Datum[]): string[] {
  return catalog.actions
    .filter((action) => action.assistant)
    .flatMap((action) => {
      const names = new Set(offered(action.fields).map((field) => field.name));
      return action.fields.filter((field) => field.by_id && names.has(field.name) && names.has(field.by_id)).map((field) => `${action.name}: ${field.name}`);
    });
}

/** The entries of «Fix a datum» of step `s2`, open, as read: each its datum and, under it, its tool. */
async function pinnable(page: Page): Promise<string[]> {
  await shown(page).locator('[data-testid=flow-assistant-addpin-s2] input').click();
  const options = page.locator('[data-testid^=flow-assistant-addpin-s2-option-]');
  await expect(options.first()).toBeVisible();
  return (await options.allInnerTexts()).map((entry) => entry.replace(/\s+/gu, ' ').trim());
}

/** A new automation in Spanish that looks for customers (`s1`) and then asks the assistant (`s2`), which may look for
 *  free times and cancel an appointment. */
async function askingWithTwoTools(page: Page) {
  const editor = await newAutomationIn(page, 'es');
  await lookUp(editor, 's1', { operation: 'customer.customer.list', said: 'Buscar clientes Clientes' });
  await editor.locator('[data-testid=flow-editor-add-assistant]').click();
  await pick(page, 'flow-assistant-addtool-s2', 'horas libres', 'Buscar horas libres');
  await pick(page, 'flow-assistant-addtool-s2', 'Anular una cita', 'Anular una cita');
  return editor;
}

test('FLOW-F37: no tool of the assistant offers a record twice in «Fix a datum», by its id beside its words', async ({ browser }) => {
  await withAppsOn({ browser, viewport: SIZES[0], apps: ['appointment', 'customer'] }, async (_page: Page, context: BrowserContext) => {
    const catalog = await api<Catalog>(context, A, 'GET', '/flow/catalog');
    expect(catalog.status, JSON.stringify(catalog.data)).toBe(200);
    expect(beside(catalog.data, (all) => unsetFields(all, {}))).toEqual([]);
    // Offering every datum apart, as «Fix a datum» did, the check finds the customer of a cancellation twice.
    expect(beside(catalog.data, (all) => all)).toContain(`${CANCEL}: customer`);
  });
});

for (const size of SIZES) {
  test(`FLOW-F37: «Fix a datum» offers each datum once and by its name, at ${size.label}`, async ({ browser }) => {
    await withAppsOn({ browser, viewport: size, apps: ['appointment', 'customer'] }, async (page: Page, context: BrowserContext) => {
      const editor = await askingWithTwoTools(page);

      const offered = await pinnable(page);
      expect(new Set(offered).size, offered.join(' · ')).toBe(offered.length);
      for (const entry of ['Cliente Anular una cita', 'Servicios Buscar horas libres', 'Profesional Buscar horas libres']) {
        expect(offered.filter((one) => one === entry), entry).toHaveLength(1);
      }
      expect(offered.filter((one) => /^(Id|Equipo) /u.test(one))).toEqual([]);
      await expectInWords(page, context);
      await capture(page, `FLOW-F37-pin-a-datum-once-${size.label}`);
      await page.locator(`[data-testid="flow-assistant-addpin-s2-option-${CANCEL}|customer"]`).click();

      const pin = `flow-assistant-pin-s2-${CANCEL}`;
      await editor.locator(`[data-testid="${pin}-customer-insert"]`).click();
      await page.locator('[data-testid="flow-picker-steps.s1.id"]').click();
      const byId = editor.locator(`[data-testid="${pin}-customer_id"]`);
      await expect(byId.locator(`[data-testid="${pin}-customer_id-label"]`)).toHaveText('Anular una cita › Cliente · obligatorio');
      await expect(byId.locator(`[data-testid="${pin}-customer_id-pill-1"]`)).toBeVisible();
      expect(await pinnable(page)).not.toContain('Cliente Anular una cita');
      await page.keyboard.press('Escape');
      expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
      await expectInWords(page, context);
      await capture(page, `FLOW-F37-customer-by-their-id-${size.label}`);

      await byId.locator(`[data-testid="${pin}-customer_id-unpill-1"]`).click();
      const byWords = editor.locator(`[data-testid="${pin}-customer"]`);
      await byWords.locator(`[data-testid="${pin}-customer-text-0"]`).fill('Ana');
      await expect(byWords.locator(`[data-testid="${pin}-customer-label"]`)).toHaveText('Anular una cita › Cliente · obligatorio');
      await expect(editor.locator(`[data-testid="${pin}-customer_id"]`)).toHaveCount(0);
      await saveSessionForTheSweep(context);
    });
  });
}
