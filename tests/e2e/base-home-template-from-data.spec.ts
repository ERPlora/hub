// A business of Spain born with only Taxes on sees «Empieza con un negocio como el tuyo» on its Home. Its owner goes
// to Settings › Data with «Ver todas las plantillas», loads the restaurant's template there and comes back with «Ir al
// inicio»: the Home, which stayed open behind Settings, no longer offers templates and «Termina de configurar tu
// negocio» counts what the template did, both without reloading. In Spanish, at 390, 834 and 1440, as the owner of hub
// `a` put back to how a business is born; after each test the load is undone and `a` gets back every app on.
// flow: BASE-F38
import { expect, test } from '@playwright/test';

import { hubAApps, snapsAs, VIEWPORTS } from './base-template-helpers';
import { shown, testid } from './page-on-view';
import { A } from './stack';

const TEMPLATE = 'restaurant.es';
const hubA = hubAApps('e2e_base_home_template_from_data_rows');
const snap = snapsAs('HOME-TEMPLATE-FROM-DATA');

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F38 — a template loaded from Settings › Data takes the templates card off the Home without reloading at ${width}`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    await hubA.homeBornInSpain(browser, viewport, async ({ page, load, card }) => {
      const progress = testid(page, 'setup-progress');
      await expect(progress).toBeVisible();
      const before = (await progress.textContent()) ?? '';
      await snap(page, 'home-empty', width);

      // «Ver todas las plantillas» moves inside the app: the Home stays open behind Settings › Data.
      await card.locator('[data-testid="blueprint-card-all"]').click();
      await expect(page).toHaveURL(/\/settings#data$/);
      await shown(page).locator(`[data-testid="templates-row-${TEMPLATE}-use"]`).click();
      const review = testid(page, 'review');
      await expect(review).toBeVisible();
      await load.startedBy(review.locator('[data-testid="review-import"]'));
      await expect(testid(page, 'report-status')).toHaveText('Todo ha entrado.');

      await testid(page, 'report-home').click();
      await expect(page).toHaveURL(`${A}/`);
      await expect(testid(page, 'setup-progress')).not.toHaveText(before);
      await expect(testid(page, 'blueprint-card')).toHaveCount(0);
      await snap(page, 'home-loaded', width);
    });
  });
}
