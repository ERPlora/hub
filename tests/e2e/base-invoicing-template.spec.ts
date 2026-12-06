// A business of Spain born with only Taxes on sees «Empieza con un negocio como el tuyo» on its Home with the three
// kinds of business (hair salon, restaurant and invoicing), and «Usar esta» on «Facturación» turns on Customers, Taxes
// and Invoicing, and nothing else: no POS, no cash register, and VeriFactu stays off for its owner to turn on. In
// Spanish, at 390, 834 and 1440, as the owner of hub `a` put back to how a business is born; after each test the load
// is undone and `a` gets back its rows with every app on and its country.
// flow: BASE-F38 VERIFACTU-F01
import { expect, test } from '@playwright/test';

import { hubAApps, snapsAs, templateLoad, VIEWPORTS } from './base-template-helpers';
import { emptyOfTemplateData, registerBusinessIn, registrationOf } from './business';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { shown, testid } from './page-on-view';
import { A } from './stack';

const TEMPLATE = 'invoicing.es';
const hubA = hubAApps('e2e_base_invoicing_template_rows');
const snap = snapsAs('INVOICING-TEMPLATE');

interface App {
  id: string;
  state: string;
}

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`the Home offers «Facturación» and it turns on Customers, Taxes and Invoicing at ${width}`, async ({ browser }) => {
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
      const offered = card.locator('[data-testid="blueprint-card-template"]');
      await expect(offered).toHaveCount(3);
      for (const name of ['Peluquería', 'Restaurante', 'Facturación']) await expect(card).toContainText(name);
      const use = card.locator(`[data-testid="blueprint-card-use-${TEMPLATE}"]`);
      await expect(use).toBeVisible();
      await snap(page, 'card', width);

      await load.startedBy(use);
      await expect(card.locator('[data-testid="blueprint-card-outcome"]')).toContainText('Ya tienes tus apps y tu catálogo');
      await snap(page, 'ready', width);

      const after = await api<{ apps: App[] }>(context, A, 'GET', '/apps');
      const on = after.data.apps.filter((app) => app.state === 'on').map((app) => app.id);
      expect(on.sort()).toEqual(['customer', 'invoice', 'tax']);
      expect(after.data.apps.find((app) => app.id === 'verifactu')?.state).toBe('off');

      await page.goto(`${A}/apps`);
      await expect(shown(page).locator('[data-testid="apps-row"]')).toHaveCount(3);
      await snap(page, 'my-apps', width);
    } finally {
      await load.undo();
      await hubA.everyAppOn(context);
      await registerBusinessIn(registration, registration.country);
      await context.close();
    }
  });
}
