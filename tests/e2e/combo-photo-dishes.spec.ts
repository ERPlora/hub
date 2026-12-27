// The dishes of the menu of the day changed for those of a photo of today's blackboard: one card that says, course by
// course, what comes in, what goes out and what stays, the choice marked «Siempre en el menú» among what stays, all of
// it also when a course changes in five ways (never cut in «y 2 más», which hid what goes out and what stays); with
// CONFIRMAR typed, as for any write that removes choices or changes the price, the menu is left as the card said. A dish
// of the blackboard that Inventory does not have comes in «nuevo en Inventario» and is created there. The e2e's
// provider sees no image, so it asks for the tool with the dishes a model would read (`E2E-ASK`); how the real model
// reads a photo is measured apart. What this file creates is named «E2E Pizarra …» and goes away before and after; the
// apps it turns on are turned off again.
// flow: COMBO-F20 COMBO-F19 BASE-F97 INVENTORY-F01
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { cardSpec, fieldsOf, VIEWPORTS } from './assistant-card-helpers';
import { card, decide, openPanelAtTheDesk, ownerIn } from './assistant-panel';
import { createProduct, stamp } from './inventory-helpers';
import { post } from './service-helpers';

const NEEDED = ['tax', 'inventory', 'combo'];
const TAG = 'E2E Pizarra';

function cleanUp(): void {
  const menus = `select id from combo_combo where name like '${TAG}%'`;
  const dishes = `select id from inventory_product where sku like 'E2E-PZ-%' or name like '${TAG}%'`;
  psql(
    [
      `delete from combo_choiceoption where product_id in (${dishes})`,
      `delete from combo_choicegroup where combo_id in (${menus})`,
      `delete from combo_combo where id in (${menus})`,
      `delete from inventory_product where id in (${dishes})`,
    ].join('; '),
  );
}

cardSpec(NEEDED, cleanUp);

/** «Menú del día» with Primeros (lentejas, and the salad always on the menu) and Segundos (merluza, hamburguesa, and
 *  the entrecot always on the menu); the dishes of today's blackboard are in Inventory already. */
async function today(context: BrowserContext) {
  const tag = stamp();
  const dish = (name: string, code: string) => createProduct(context, { name: `${TAG} ${name} ${tag}`, sku: `E2E-PZ-${code}-${tag}` });
  const [lentils, salad, hake, burger, steak, asparagus, squid] = await Promise.all([
    dish('Lentejas', 'LEN'), dish('Ensalada mixta', 'ENS'), dish('Merluza', 'MER'), dish('Hamburguesa', 'HAM'),
    dish('Entrecot', 'ENT'), dish('Espárragos', 'ESP'), dish('Calamares', 'CAL'),
  ]);
  const menu = await post<{ id: string; name: string }>(context, '/combo/combos', {
    name: `${TAG} Menú del día ${tag}`, price: 1350, tax_category_key: 'restaurant.food',
  });
  const starters = await post<{ id: string; name: string }>(context, '/combo/groups', { combo_id: menu.id, name: 'Primeros' });
  const mains = await post<{ id: string; name: string }>(context, '/combo/groups', { combo_id: menu.id, name: 'Segundos' });
  await post(context, '/combo/options', { group_id: starters.id, product_id: lentils.id });
  const kept = await post<{ id: string }>(context, '/combo/options', { group_id: starters.id, product_id: salad.id });
  await post(context, '/combo/options/update', { id: kept.id, always_on_menu: true }, 200);
  await post(context, '/combo/options', { group_id: mains.id, product_id: hake.id });
  await post(context, '/combo/options', { group_id: mains.id, product_id: burger.id });
  const always = await post<{ id: string }>(context, '/combo/options', { group_id: mains.id, product_id: steak.id });
  await post(context, '/combo/options/update', { id: always.id, always_on_menu: true }, 200);
  return { lentils, salad, hake, burger, steak, asparagus, squid, menu };
}

test('combo-photo-dishes — the dishes of a photo come in on one card that keeps the ones always on the menu', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const { lentils, salad, hake, burger, steak, asparagus, squid, menu } = await today(context);
  // Without the run's stamp: with it, the name is as like the other dishes as a misreading, and is asked about.
  const pisto = `${TAG} Pisto`;
  await openPanelAtTheDesk(page);

  const fields = await fieldsOf(page, 'combo__combo__renew', {
    combo_id: menu.id,
    courses: [
      { group: 'Primeros', products: [asparagus.name] },
      { group: 'Segundos', products: [squid.name, pisto] },
    ],
    price: 1050,
  });
  expect(fields.map((field) => [field.label, field.value])).toEqual([
    ['Menú', menu.name],
    ['Primeros', [`Entra: ${asparagus.name}`, `Sale: ${lentils.name}`, `Se queda: ${salad.name} (siempre en el menú)`]],
    [
      'Segundos',
      [
        `Entra: ${squid.name}`, `Entra: ${pisto} (nuevo en Inventario)`, `Sale: ${hake.name}`, `Sale: ${burger.name}`,
        `Se queda: ${steak.name} (siempre en el menú)`,
      ],
    ],
    ['Precio cerrado nuevo', 1050],
  ]);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(card(page)).toContainText('Cambiar los platos en Menús y combos');
    await expect(card(page)).toContainText(`Se queda: ${salad.name} (siempre en el menú)`);
    await expect(card(page)).toContainText(`Entra: ${pisto} (nuevo en Inventario)`);
    // Past four changes in a course, every one: what goes out and what stays are what the person checks.
    await expect(card(page)).toContainText(`Sale: ${burger.name}, Se queda: ${steak.name} (siempre en el menú)`);
    await expect(card(page)).not.toContainText(' más');
    await expect(card(page).locator('[data-testid="assistant-confirm-input"]')).toHaveCount(1);
    await untilStill(page);
    await capture(page, `hub-3210-photo-card-es-${vp.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await card(page).locator('[data-testid="assistant-confirm-input"] input').fill('confirmar');
  await expect(card(page).locator('[data-testid="assistant-confirm-submit"] button')).toBeEnabled();
  await decide(page, 'submit');

  type Detail = { price: number; groups: { name: string; options: { product_name: string; always_on_menu: boolean }[] }[] };
  await expect
    .poll(async () => {
      const detail = (await api<Detail>(context, A, 'GET', `/combo/combos/detail?id=${menu.id}`)).data;
      return [detail.price, detail.groups.map((group) => [group.name, group.options.map((option) => option.product_name)])];
    })
    .toEqual([1050, [['Primeros', [salad.name, asparagus.name]], ['Segundos', [steak.name, squid.name, pisto]]]]);
  await context.close();
});
