// A business that only invoices by hand, as the owner of hub `a` in Spanish, in the three viewports: Customers, Taxes,
// Invoicing and VeriFactu on, and Sales on too, as it stayed in a business where Invoicing used to bring it. In Apps,
// Sales turns off alone, with nothing going along, while Invoicing and VeriFactu stay on; then a full invoice issued by
// hand gets its VeriFactu record, sealed for the AEAT's test environment, with Sales still off. `a` goes back after.
// flow: BASE-F23 INVOICE-F03
import { expect, test } from '@playwright/test';

import { flipApp } from './apps-switch-helpers';
import { GRATIS, hubAAroundTheFile, pushPhoto, search, writeApps } from './base-app-activation-helpers';
import { A, appRow, psql, signedInSpanish } from './helpers';
import { ensureIssuer, issueManualInvoice } from './invoice-helpers';
import { toastSaying } from './toast-helpers';

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

const ON = ['customer', 'tax', 'invoice', 'verifactu', 'sale'];
const CHOSEN = ['invoice', 'verifactu'];

/** `a`'s row of `app` as `state:chosen`, or `none`. */
const stored = (app: string) =>
  psql(`select coalesce((select state || ':' || chosen from base_appactivation where host = 'a' and app = '${app}'), 'none')`);

const list = (labels: string[]) => labels.map((label) => `'${label}'`).join(', ');

hubAAroundTheFile();

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F23 INVOICE-F03 — Sales turns off beside Invoicing and VeriFactu, and a full invoice by hand reaches VeriFactu's test environment, at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    await writeApps(
      [
        "update base_appactivation set state = 'off', chosen = false where host = 'a'",
        `update base_appactivation set state = 'on', chosen = (app in (${list(CHOSEN)})) where host = 'a' and app in (${list(ON)})`,
      ].join('; '),
    );
    const { context, page } = await signedInSpanish(browser, viewport, '/apps');
    // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
    if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
    try {
      await search(page, 'Ventas');
      await flipApp(page, 'sale');
      const askOff = page.locator('.ep-confirm-dialog').last();
      await expect(askOff).toContainText('¿Desactivar Ventas / TPV?');
      await expect(askOff).not.toContainText('se desactiva con ella');
      await askOff.getByRole('button', { name: 'Desactivar' }).click();
      await expect(toastSaying(page, 'Ventas / TPV está desactivada.')).toBeVisible();
      await expect(appRow(page, 'sale')).toHaveCount(0);
      expect(['sale', 'invoice', 'verifactu', 'tax', 'customer'].map(stored)).toEqual([
        'off:false',
        'on:true',
        'on:true',
        'on:false',
        'on:false',
      ]);

      await ensureIssuer(context);
      const invoice = await issueManualInvoice(context, `e2e Consultoría sin TPV ${width}`);
      expect(invoice.invoice_type).toBe('F1');
      const record = psql(
        `select environment || ' ' || qr_url from verifactu_record where invoice_id = '${invoice.id}' and record_type = 'alta'`,
      );
      expect(record).toMatch(/^testing https:\/\/prewww2\.aeat\.es\//);
      expect(record).not.toContain('agenciatributaria.gob.es');
      expect(stored('sale')).toBe('off:false');
      await page.goto(`${A}/invoice/invoices`);
      await expect(page.getByText(invoice.number).first()).toBeVisible();
    } finally {
      await context.close();
    }
  });
}
