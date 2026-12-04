// A business of Spain born with only Taxes on sees «Empieza con un negocio como el tuyo» on its Home with the three
// kinds of business (hair salon, restaurant and invoicing), and «Usar esta» on «Facturación» turns on Customers, Taxes
// and Invoicing, and nothing else: no POS, no cash register, and VeriFactu stays off for its owner to turn on. In
// Spanish, at 390, 834 and 1440, as the owner of hub `a` put back to how a business is born; after each test the load
// is undone and `a` gets back its rows with every app on and its country.
// flow: BASE-F38 VERIFACTU-F01
import { expect, type Page, test } from '@playwright/test';

import { appRowsCopy, bounceTasks } from './app-rows-helpers';
import { emptyOfTemplateData } from './business';
import {
  A,
  api,
  horizontalOverflow,
  psql,
  registerBusinessIn,
  registrationOf,
  shot,
  shown,
  signedInSpanish,
  testid,
  untilStill,
} from './helpers';

const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

const appRows = appRowsCopy('e2e_base_invoicing_template_rows');
const TEMPLATE = 'invoicing.es';

interface App {
  id: string;
  state: string;
}

async function snap(page: Page, step: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await untilStill(page);
  expect(await horizontalOverflow(page), `${step} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`INVOICING-TEMPLATE-${step}-${width}`), fullPage: true });
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(() => {
  const kept = Number(psql("select count(*) from base_appactivation where host = 'a' and state = 'on'"));
  if (!kept) throw new Error("`a` has no app on: run `manage.py seed_local_hubs` on this run's database first.");
  appRows.keep();
});

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`the Home offers «Facturación» and it turns on Customers, Taxes and Invoicing at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const registration = registrationOf('a');
    const { context, page } = await signedInSpanish(browser, viewport, '/');
    let loadId = '';
    try {
      await registerBusinessIn(registration, 'ES');
      await emptyOfTemplateData(context, A);
      psql("delete from base_appactivation where host = 'a'");
      await bounceTasks(context, 'enable', 'disable');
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

      const imported = page.waitForResponse(
        (response) => response.url().endsWith('/api/settings/data/blueprints/import') && response.request().method() === 'POST',
      );
      await use.click();
      const answer = await imported;
      const load = (await answer.json()) as { id: string; status: string; report: { apps: { id: string }[] } };
      loadId = load.id;
      expect([answer.status(), load.status], JSON.stringify(load.report)).toEqual([200, 'complete']);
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
      if (loadId) {
        const undone = await api(context, A, 'POST', '/settings/data/imports/undo', { id: loadId });
        expect(undone.status, 'the load is undone').toBe(200);
      }
      appRows.putBack();
      await bounceTasks(context, 'disable', 'enable');
      await registerBusinessIn(registration, registration.country);
      await context.close();
    }
  });
}
