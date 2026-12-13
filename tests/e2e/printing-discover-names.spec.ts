// «Search printers» inside the app (PRINTING-F02, apps/printing/WORKBOOK.md), with the Hub in Spanish: a network
// printer the device found knowing only its address comes from the app without a name, and the window names it in
// the person's language, «Impresora de red (<address>)», never in English; «Añadir» opens «Nueva impresora» with
// that name. The app's bridge is answered by the test (no network scan here) and nothing is saved. Screenshots in
// the three viewports.
// flow: PRINTING-F02
import { expect, test } from '@playwright/test';

import { dialog } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { fleetShots, printersReady } from './printing-helpers';

/** An address no printer of the e2e businesses has, so the row offers «Añadir». */
const ADDRESS = '192.168.158.41';
const NAMED = `Impresora de red (${ADDRESS})`;

test('PRINTING-F02: inside the app a printer found without a name is named in Spanish, and «Añadir» keeps that name', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/printing/printers');
  await saveSessionForTheSweep(context);
  await context.addInitScript((address) => {
    const invoke = (command: string) =>
      command === 'erplora_discover_printers'
        ? Promise.resolve({ status: 'scanned', printers: [{ id: `network:${address}:9100`, name: '', type: 'network', paper_width: 80 }] })
        : Promise.reject('unknown_command');
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke } };
  }, ADDRESS);
  await page.reload();
  await printersReady(page);
  await shown(page).locator('[data-testid=printing-printers-discover]').click();
  const modal = dialog(page, 'printing-discover');
  const row = modal.locator('[data-testid=printing-discover-row]');
  await expect(row.locator('h3')).toHaveText(NAMED);
  await expect(row).not.toContainText('Network');
  await fleetShots(page, 'APP-158-PRINTING-F02-nameless', async () => {
    await expect(modal.locator('[data-testid=printing-discover-row-0-add]')).toBeVisible();
  });
  await modal.locator('[data-testid=printing-discover-row-0-add]').click();
  const form = dialog(page, 'printing-printer');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=printing-printer-name] input')).toHaveValue(NAMED);
  await context.close();
});
