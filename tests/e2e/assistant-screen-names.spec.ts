// What the assistant's model hears of a write it ran, in Spanish (hub#2675): each value by the name the screens give
// it, in place of its code, so it cannot write the code beside the name; an operation it composes automations with keeps
// its name, with what the screens call it beside it. End to end with the stack's SaaS gateway and the e2e's provider (assistant-provider.ts,
// `E2E-ASK <tool> <JSON>`), which records what the model was told: the SaaS must be seeded with it (README of this
// folder, «El asistente»). The owner, in Spanish, adds a customer (her stage «Contacto» and source «En el local», never
// «lead» or «walk_in»), a product (its tax category «Restauración — comida», never «restaurant.food») and an automation
// that creates a task (the permission it lacks, «Crear una tarea», as its Permissions tab says, never
// «task.task.create»). Each confirmed, the panel says it is done at three sizes. What this file creates carries
// `e2e.`, `E2E-` or `E2E Sn` and goes away; the apps it turns on are turned off again.
// flow: CUSTOMER-F01 INVENTORY-F01 FLOW-F17
import { expect, type Page, test } from '@playwright/test';

import { psql } from './psql';
import { DONE } from './assistant-provider';
import { askForACard, decide, lastAnswer, lastAnswerAtEachSize, leave, openPanelAtTheDesk, ownerIn, signedInWith } from './assistant-panel';
import { emptyMonth } from './assistant-real';
import { cleanUp as cleanCustomers, e2eName } from './customer-helpers';
import { cleanInventory } from './inventory-helpers';
import { lastToolResult, providerSpec } from './provider-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const FLOW = `E2E Sn ${RUN}`;
const NEEDED = ['customer', 'inventory', 'flow', 'task'];

function cleanUp(): void {
  cleanCustomers();
  cleanInventory();
  psql(`delete from flow_flow where name like 'E2E Sn %'`);
}

const provider = providerSpec(cleanUp);

let signedIn: Awaited<ReturnType<typeof signedInWith>> | undefined;

test.beforeAll(async ({ browser }) => {
  signedIn = await signedInWith(browser, NEEDED);
});

test.afterAll(async () => {
  if (signedIn) await leave(signedIn.context, signedIn.turnedOn);
});

test.beforeEach(() => emptyMonth());

/** Asks in Spanish for `tool` with `data`, confirms its card and sees the answer at each size, captured as `key`. */
async function confirmed(page: Page, ask: string, tool: string, data: Record<string, unknown>, key: string): Promise<Record<string, unknown>> {
  await askForACard(page, `${ask} E2E-ASK ${tool} ${JSON.stringify(data)}`, { timeout: 30_000 });
  await decide(page, 'submit');
  await expect(lastAnswer(page)).toContainText(DONE.es);
  await lastAnswerAtEachSize(page, key);
  await page.setViewportSize({ width: 1440, height: 900 });
  return lastToolResult(provider());
}

test('a new customer reaches the model with her stage and source as her card names them', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await openPanelAtTheDesk(page);
  const answer = await confirmed(page, 'Da de alta a una clienta nueva.', 'customer__customer__create', { name: e2eName('Lucía Gómez QA') }, 'ASSISTANT-SCREEN-NAMES-customer');
  expect([answer.lifecycle_stage, answer.source]).toEqual(['Contacto', 'En el local']);
  expect(JSON.stringify(answer)).not.toMatch(/"lead"|"walk_in"/);
  await context.close();
});

test('a new product reaches the model with its tax category by its name', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await openPanelAtTheDesk(page);
  const product = { name: `E2E Croquetas ${RUN}`, sku: `E2E-SN-${RUN}`, price: 850, tax_category_key: 'restaurant.food' };
  const answer = await confirmed(page, 'Crea el producto Croquetas.', 'inventory__product__create', product, 'ASSISTANT-SCREEN-NAMES-product');
  expect(answer.tax_category_key).toBe('Restauración — comida');
  expect(JSON.stringify(answer)).not.toContain('restaurant.food');
  await context.close();
});

test('an automation that creates a task reaches the model with the permission it lacks as its Permissions tab says it', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await openPanelAtTheDesk(page);
  const automation = {
    name: FLOW,
    trigger: { kind: 'manual' },
    steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Prueba' } }],
  };
  const answer = await confirmed(page, 'Crea la automatización Prueba, solo a mano, que cree una tarea Prueba.', 'flow__flow__create', automation, 'ASSISTANT-SCREEN-NAMES-flow');
  expect(answer.missing_grants).toEqual(['task.task.create']);
  expect(answer.screen_names).toMatchObject({ missing_grants: { 'task.task.create': 'Crear una tarea' } });
  await context.close();
});
