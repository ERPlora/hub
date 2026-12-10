// flow: FLOW-F04
// A card of the gallery says how the automation made with it is, and «Verla» opens that one. Before, it took for its
// own the first automation on its event with its action: «Avisar de una venta grande», used and left paused, said
// «Activa» and opened another one that creates a task with every sale; «Revisar la caja al cerrarla», never used,
// said the state of one that only checks a closing with a gap. Seen on a tablet in portrait, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { idFromUrl } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const KEY = 'fix-flow-gallery-own-automation';
const TABLET = THREE_SIZES[1];
const TASK = 'task.task.create';

const created: string[] = [];
const titles: string[] = [];

test.afterAll(() => {
  const ids = created.filter((id) => /^[0-9a-f-]{36}$/.test(id)).map((id) => `'${id}'`);
  const statements: string[] = [];
  if (ids.length) statements.push(`delete from flow_flowrun where flow_id in (${ids.join(', ')})`, `delete from flow_flow where id in (${ids.join(', ')})`);
  for (const title of titles) statements.push(`delete from task_task where title like '${title.replaceAll("'", "''")}%'`);
  if (statements.length) psql(statements.join('; '));
});

const card = (page: Page, id: string) => shown(page).locator(`[data-testid=flow-card-open-${id}]`);
const panel = (page: Page, id: string) => shown(page).locator(`[data-testid=flow-card-panel-${id}]`);

/** An automation made through the API, not from a card, allowed and switched on. Its id. */
async function onAndAllowed(page: Page, body: Record<string, unknown>): Promise<string> {
  const made = await api<{ id: string }>(page.context(), A, 'POST', '/flow/flows', body);
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  created.push(made.data.id);
  expect((await api(page.context(), A, 'POST', '/flow/flows/grant', { id: made.data.id, operations: [TASK] })).status).toBe(200);
  expect((await api(page.context(), A, 'POST', '/flow/flows/set_enabled', { id: made.data.id, enabled: true })).status).toBe(200);
  return made.data.id;
}

test('FLOW-F04 a card says how the automation made with it is, never another on its event with its action', async ({ browser }) => {
  const stamp = Date.now().toString(36);
  const title = `E2E Galería ${stamp}`;
  titles.push(title);
  const { context, page } = await signedInSpanish(browser, TABLET, '/flow/automations');
  try {
    await card(page, 'bigSaleTask').click();
    await shown(page).locator('[data-testid=flow-card-use-bigSaleTask]').click();
    await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+\?tab=permissions$/);
    const fromTheCard = idFromUrl(page);
    created.push(fromTheCard);

    const everySale = `${title}: tarea con cada venta`;
    await onAndAllowed(page, {
      name: everySale,
      trigger: { kind: 'event', event: 'sale.sale.completed' },
      steps: [{ id: 's1', kind: 'command', operation: TASK, params: { title: `${title} venta` } }],
    });
    await onAndAllowed(page, {
      name: `${title}: descuadre de caja`,
      trigger: { kind: 'event', event: 'cash_register.session.closed', filter: { 'input.difference': { neq: 0 } } },
      steps: [{ id: 's1', kind: 'command', operation: TASK, params: { title: `${title} caja` } }],
    });

    await page.goto(`${A}/flow/automations`);
    await expect(card(page, 'bigSaleTask')).toContainText('En pausa');
    await expect(card(page, 'bigSaleTask')).not.toContainText('Activa');
    await card(page, 'bigSaleTask').click();
    await expect(panel(page, 'bigSaleTask')).toContainText(`Ojo: «${everySale}» ya se dispara con lo mismo.`);
    await panel(page, 'bigSaleTask').scrollIntoViewIfNeeded();
    await capture(page, `${KEY}-${TABLET.label}`);
    await shown(page).locator('[data-testid=flow-card-see-bigSaleTask]').click();
    await page.waitForURL(new RegExp(`/flow/automations/${fromTheCard}`));

    await page.goto(`${A}/flow/automations`);
    for (const state of ['Activa', 'En pausa', 'Sin terminar']) await expect(card(page, 'cashClose')).not.toContainText(state);
    await card(page, 'cashClose').click();
    await expect(panel(page, 'cashClose')).toBeVisible();
    await expect(shown(page).locator('[data-testid=flow-card-see-cashClose]')).toHaveCount(0);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});
