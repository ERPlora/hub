// A business of Spain born with only Taxes on sees «Empieza con un negocio como el tuyo» on its Home. Its owner goes
// to Settings › Data with «Ver todas las plantillas», loads the restaurant's template there and comes back with «Ir al
// inicio»: the Home, which stayed open behind Settings, no longer offers templates and «Termina de configurar tu
// negocio» counts what the template did, both without reloading. In Spanish, at 390, 834 and 1440, as the owner of hub
// `a` put back to how a business is born; after each test the load is undone and `a` gets back every app on.
// flow: BASE-F38
import { expect, test } from '@playwright/test';

import { hubAApps, snapsAs, templateLoad, VIEWPORTS } from './base-template-helpers';
import { emptyOfTemplateData, registerBusinessIn, registrationOf } from './business';
import { api } from './hub-api';
import { signedInSpanish } from './login';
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
    const registration = registrationOf('a');
    const { context, page } = await signedInSpanish(browser, viewport, '/');
    const load = templateLoad(context);
    try {
      await registerBusinessIn(registration, 'ES');
      await emptyOfTemplateData(context, A);
      await hubA.bornOff(context);
      // A business of Spain is born with Taxes on.
      const taxes = await api(context, A, 'POST', '/apps/enable', { app: 'tax' });
      expect(taxes.status, JSON.stringify(taxes.data)).toBe(200);

      await page.goto(`${A}/`);
      const card = testid(page, 'blueprint-card');
      await expect(card).toContainText('Empieza con un negocio como el tuyo');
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
    } finally {
      await load.undo();
      await hubA.everyAppOn(context);
      await registerBusinessIn(registration, registration.country);
      await context.close();
    }
  });
}
