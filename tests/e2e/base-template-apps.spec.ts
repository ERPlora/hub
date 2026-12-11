// A business of Spain born with only Taxes on sees «Empieza con un negocio como el tuyo» on its Home with the four
// kinds of business (distribution, hair salon, restaurant and invoicing). «Usar esta» on «Facturación» turns on
// Customers, Taxes and Invoicing; on «Distribución», Sales orders with Customers, Inventory, Price lists, Invoicing and
// Taxes, and its catalog by the case. Nothing else: no POS, no cash register, and VeriFactu stays off for its owner to
// turn on. In Spanish, at 390, 834 and 1440, as the owner of hub `a` put back to how a business is born; after each
// test the load is undone and `a` gets back its rows with every app on and its country.
// flow: BASE-F38 VERIFACTU-F01 INVENTORY-F26
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { hubAApps, snapsAs, VIEWPORTS } from './base-template-helpers';

const hubA = hubAApps('e2e_base_template_apps_rows');

interface App {
  id: string;
  state: string;
}

interface Template {
  id: string;
  name: string;
  snap: ReturnType<typeof snapsAs>;
  apps: string[];
  /** What else the template brought, checked through the API. */
  brought?: (context: BrowserContext) => Promise<void>;
}

/** Distribution's catalog by the case: the loin is sold by weight, in cases of about 5 kg. */
async function loinByTheCase(context: BrowserContext): Promise<void> {
  const loin = await api<{ rows: { name: string; unit: string; box_weight: string | null }[] }>(
    context,
    A,
    'GET',
    '/inventory/products?search=Lomo',
  );
  expect(loin.data.rows.map((row) => [row.name, row.unit, row.box_weight])).toEqual([['Lomo de cerdo caja', 'kg', '5.000']]);
}

const TEMPLATES: Template[] = [
  { id: 'invoicing.es', name: 'Facturación', snap: snapsAs('INVOICING-TEMPLATE'), apps: ['customer', 'invoice', 'tax'] },
  {
    id: 'distribution.es',
    name: 'Distribución',
    snap: snapsAs('DISTRIBUTION-TEMPLATE'),
    apps: ['customer', 'inventory', 'invoice', 'pricing', 'sales_order', 'tax'],
    brought: loinByTheCase,
  },
];

for (const template of TEMPLATES) {
  for (const [label, viewport] of Object.entries(VIEWPORTS)) {
    const width = Number(label);

    test(`the Home offers «${template.name}» and it turns on only its apps at ${width}`, async ({ browser }) => {
      test.setTimeout(240_000);
      await hubA.homeBornInSpain(browser, viewport, async ({ context, page, load, card }) => {
        const offered = card.locator('[data-testid="blueprint-card-template"]');
        await expect(offered).toHaveCount(4);
        for (const name of ['Distribución', 'Peluquería', 'Restaurante', 'Facturación']) await expect(card).toContainText(name);
        const use = card.locator(`[data-testid="blueprint-card-use-${template.id}"]`);
        await expect(use).toBeVisible();
        await template.snap(page, 'card', width);

        await load.startedBy(use);
        await expect(card.locator('[data-testid="blueprint-card-outcome"]')).toContainText('Ya tienes tus apps y tu catálogo');
        await template.snap(page, 'ready', width);

        const after = await api<{ apps: App[] }>(context, A, 'GET', '/apps');
        const on = after.data.apps.filter((app) => app.state === 'on').map((app) => app.id);
        expect(on.sort()).toEqual(template.apps);
        expect(after.data.apps.find((app) => app.id === 'verifactu')?.state).toBe('off');
        await template.brought?.(context);

        await page.goto(`${A}/apps`);
        await expect(shown(page).locator('[data-testid="apps-row"]')).toHaveCount(template.apps.length);
        await template.snap(page, 'my-apps', width);
      });
    });
  }
}
