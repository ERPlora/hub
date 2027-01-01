// The screens of VeriFactu › Configuration in the three sizes, and what its authorisation says is missing.
import { expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { FLOW_VIEWPORTS } from './invoice-helpers';
import { shown } from './page-on-view';

/** The page in the three sizes, as `APP-VERIFACTU-<flow>-<size>`, each once `ready` says it painted. */
export async function flowShots(page: Page, flow: string, ready: (page: Page) => Promise<void>): Promise<void> {
  const restore = page.viewportSize() ?? { width: 1280, height: 860 };
  for (const viewport of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    await capture(page, `APP-VERIFACTU-${flow}-${viewport.label}`);
  }
  await page.setViewportSize(restore);
}

/** «Enviar a revisión» pressed with nothing filled in says what is missing next to each thing, brings the first one into
 *  view and sends nothing. */
export async function saysWhatIsMissing(page: Page, grant: Locator): Promise<void> {
  await grant.locator('[data-testid=verifactu-grant-submit]').click();
  await expect(grant.locator('[data-testid=verifactu-grant-missing-signed_model]')).toHaveText('Adjunta el modelo firmado.');
  const signer = grant.locator('[data-testid=verifactu-grant-signer-name]');
  await expect(signer).toContainText('Rellena este campo.');
  await expect(signer).toBeInViewport();
  await flowShots(page, 'F05-missing', async (p) => {
    await expect(shown(p).locator('[data-testid=verifactu-grant-missing-id_copy]')).toBeVisible();
  });
  await expect(grant.locator('[data-testid=verifactu-grant-error]')).toHaveCount(0);
}
