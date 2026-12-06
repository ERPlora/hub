// flow: BASE-F134 PRINTING-F06 PRINTING-F24 ONLINE_BOOKING-F07
// The business's logo, uploaded once in Settings › Business and used wherever it is needed, in each of the three
// sizes: the owner is refused a file that is no image, uploads the logo and sees it with how it prints (a 1-bit
// picture beside it), removes it and puts it back; Printing's settings offer «Print the logo» and say where it prints;
// a receipt queued meanwhile carries the logo's dots and a kitchen order does not; the booking settings point to
// Settings › Business instead of an uploader of their own. The business is left without a logo if it had none.
import { writeFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { chooseBusinessLogo, hasBusinessLogo, removeBusinessLogo } from './business-logo';
import { ownerPage, post } from './service-helpers';

let hadLogo = true;

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/settings#business');
  hadLogo = await hasBusinessLogo(context);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (hadLogo) return;
  const { context } = await ownerPage(browser, '/settings#business');
  await removeBusinessLogo(context);
  await context.close();
});

/** The screenshot in the shots folder, and beside the test's own output, which a run on a stack of its own keeps. */
async function shoot(page: Page, name: string): Promise<void> {
  writeFileSync(test.info().outputPath(`${name}.png`), await capture(page, name));
}

const loaded = (page: Page, testid: string) =>
  shown(page).locator(`[data-testid=${testid}]`).evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth);

FLOW_VIEWPORTS.forEach((vp, index) => {
  test(`the business's logo, uploaded once and used where it is needed, at ${vp.label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/settings#business', vp);
    try {
      // BASE-F134: a file that is no image is refused under the picture.
      const view = shown(page);
      await expect(view.locator('[data-testid=business-logo-card]')).toBeVisible();
      const refused = page.waitForResponse((response) => response.url().endsWith('/api/business/logo') && response.status() === 422);
      await view.locator('[data-testid=business-logo-file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('not a png') });
      await refused;
      await expect(view.locator('[data-testid=business-logo-error]')).toHaveText('This file is not a PNG image.');

      // Uploaded at once: the logo and how it prints.
      const kept = await chooseBusinessLogo(page);
      await expect.poll(() => loaded(page, 'business-logo-image')).toBeGreaterThan(0);
      await expect.poll(() => loaded(page, 'business-logo-print-image')).toBeGreaterThan(0);
      await expect(view.locator('[data-testid=business-logo-print-label]')).toHaveText('How it prints');
      const shownLogo = await api<{ logo_url: string; logo_print_url: string }>(context, A, 'GET', '/business');
      expect([shownLogo.data.logo_url, shownLogo.data.logo_print_url]).toEqual([kept.url, kept.print_url]);
      await view.locator('[data-testid=business-logo-card]').scrollIntoViewIfNeeded();
      await shoot(page, `BASE-F134-logo-${vp.label}`);

      // «Remove», then back.
      await view.locator('[data-testid=business-logo-remove]').click();
      await expect(view.locator('[data-testid=business-logo-empty]')).toBeVisible();
      await expect(view.locator('[data-testid=business-logo-print]')).toHaveCount(0);
      await shoot(page, `BASE-F134-no-logo-${vp.label}`);
      await chooseBusinessLogo(page);

      // PRINTING-F06: «Print the logo», on, with where it prints.
      await page.goto('/printing/settings');
      await expect(shown(page).locator('[data-testid=printing-settings-label-print_logo]')).toHaveText('Print the logo');
      await expect(shown(page).locator('[data-testid=printing-settings-hint-print_logo]')).toContainText('Settings › Business');
      await expect(shown(page).locator('[data-testid=printing-setting-print_logo]')).toHaveJSProperty('checked', true);
      await shoot(page, `PRINTING-F06-print-logo-${vp.label}`);

      // PRINTING-F24: a receipt carries the logo's dots; a kitchen order does not.
      const key = `e2e-logo-${Date.now().toString(36)}-${index}`;
      const receipt = { receipt_id: `T-LOGO-${index}`, items: [{ name: 'Café', quantity: 1, total: 1.5 }], total: 1.5 };
      await post(context, '/printing/jobs', { document_type: 'receipt', document: receipt, job_key: `${key}-r` });
      await post(context, '/printing/jobs', { document_type: 'kitchen_order', document: { items: [{ name: 'Café', quantity: 1 }] }, job_key: `${key}-k` });
      const width = (suffix: string) => psql(`select coalesce(document->'logo'->>'width', '') from printing_printjob where job_key = '${key}-${suffix}'`);
      expect([width('r'), width('k')]).toEqual([expect.stringMatching(/^\d+$/), '']);
      psql(`delete from printing_printjob where job_key like '${key}-%'`);

      // ONLINE_BOOKING-F07: the booking settings point to Settings › Business.
      await page.goto('/online_booking/settings');
      const note = shown(page).locator('[data-testid=ob-settings-logo-note]');
      await expect(note).toContainText('The page’s logo is your business’s.');
      await expect(shown(page).locator('[data-testid=ob-settings-logo-file]')).toHaveCount(0);
      await note.scrollIntoViewIfNeeded();
      await shoot(page, `ONLINE_BOOKING-F07-logo-note-${vp.label}`);
      await shown(page).locator('[data-testid=ob-settings-logo-link]').click();
      await expect(page).toHaveURL(/\/settings#business$/);
      await expect(shown(page).locator('[data-testid=business-logo-image]')).toHaveAttribute('src', kept.url);
    } finally {
      await context.close();
    }
  });
});
