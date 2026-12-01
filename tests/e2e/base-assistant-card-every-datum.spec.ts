// flow: assistant-card (BASE-F97 INVENTORY-F01 TABLE-F07 BASE-F127)
// The one line of a normal write's card says every datum it sends, each by its name after the first: a new product its
// category and its code, twenty new tables their seats and their shape, which the assistant may choose without asking.
// A new role says its own name first and then the role it is based on, never that role alone, which read as the new
// one. Each card is cancelled: nothing is created but the category and the zone the cards name.
import { type Page, test } from '@playwright/test';

import { seenAtEachSize as seen } from './assistant-card-helpers';
import { askForACard, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { panelSpec } from './provider-helpers';
import { post } from './service-helpers';

panelSpec();

const KEY = 'FIX-HUB-2654-CARD-EVERY-DATUM';

const seenAtEachSize = (page: Page, line: RegExp, name: string): Promise<void> => seen(page, line, KEY, name);

test('BASE-F97 INVENTORY-F01 TABLE-F07 BASE-F127 — in Spanish a normal card says every datum, and a new role its own name first', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['customer', 'tax', 'sale', 'inventory', 'table']);
  const stamp = Date.now().toString(36);
  const desserts = await post<{ id: string }>(context, '/inventory/categories', { name: `E2E Postres ${stamp}` });
  const room = await post<{ id: string }>(context, '/table/zones', { name: `E2E Sala ${stamp}` });
  await openPanelInSpanish(page);

  const product = { name: 'E2E Tarta de la abuela', sku: `E2E-TARTA-${stamp}`, price: 550, tax_category_key: 'restaurant.food', category_ids: [desserts.id] };
  await askForACard(page, `E2E-ASK inventory__product__create ${JSON.stringify(product)}`);
  const productLine = new RegExp(
    `Crear en .+: E2E Tarta de la abuela · Precio: 5,50\\s€ · Categoría fiscal: Restauración — comida · 10\\s% · SKU: E2E-TARTA-${stamp} · Categorías: E2E Postres ${stamp}`,
  );
  await seenAtEachSize(page, productLine, 'product');

  const tables = { zone_id: room.id, count: 20, start_number: 9, capacity: 4, shape: 'square' };
  await askForACard(page, `E2E-ASK table__table__bulk_create ${JSON.stringify(tables)}`);
  await seenAtEachSize(page, new RegExp(`.+ en Mesas: E2E Sala ${stamp} · Recuento: 20 · Primer número: 9 · Aforo: 4 · Forma: Cuadrada`), 'tables');

  await askForACard(page, `E2E-ASK base__role__create ${JSON.stringify({ name: `E2E Cajero ${stamp}`, based_on: 'hub_employee' })}`);
  await seenAtEachSize(page, new RegExp(`Crear en Empleados: E2E Cajero ${stamp} · A partir de: Empleado`), 'role');

  await leave(context, turnedOn);
});
