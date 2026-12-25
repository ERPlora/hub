// The assistant's card for an automation (FLOW-F17, BASE-F97): a draft says its name, when it starts and each step in
// the words of the Automations list and editor, never the codes of its definition (hub#2300); a change of its steps
// says each one in those words, never how many there are. End to end with the
// stack's SaaS gateway and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded
// with it (README of this folder, «El asistente»). The owner, in Spanish, asks for the case of the issue: a task to
// review the closing every time the till closes; cancelled, no draft is left. What this file creates carries
// `E2EFac` and goes away; the apps it turns on are turned off again. The change is cancelled too: its steps stay.
// flow: FLOW-F17 BASE-F97

import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { THREE_SIZES as VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { cardSpec, literally, seenUnder, VIEWPORTS as CARD_VIEWPORTS } from './assistant-card-helpers';
import { askForACard, cancelAtComputerSize, card, openPanelAtTheDesk, ownerIn } from './assistant-panel';

const KEY = 'FIX-HUB-FLOW-ASSISTANT-CARD-SAYS-ITS-CODES';
const TAG = 'E2EFac';
/** The apps the draft names: Automations, the till whose closing starts it and the task it leaves. */
const NEEDED = ['flow', 'cash_register', 'task'];

function cleanup(): void {
  psql(`delete from flow_draft where name like '${TAG}%'`);
  psql(`delete from flow_flow where name like '${TAG}%'`);
}

cardSpec(NEEDED, cleanup);

test('flow-assistant-card — a draft says when it starts and its steps in words, never its codes', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const draft = {
    name: `${TAG} Repasar el cierre de caja`,
    definition: {
      trigger: { kind: 'event', event: 'cash_register.session.closed' },
      steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Repasar el cierre', priority: 'medium' } }],
    },
    notes: [],
  };
  await openPanelAtTheDesk(page);
  await askForACard(page, `E2E-ASK flow__draft__propose ${JSON.stringify(draft)}`);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(card(page)).toContainText(`Proponer en Automatizaciones: ${draft.name} · Arranca con: Cuando se cierra una caja · Pasos: Crear una tarea`);
    for (const code of ['cash_register.session.closed', 'task.task.create', 'command', 'medium']) await expect(card(page)).not.toContainText(code);
    await untilStill(page);
    await capture(page, `${KEY}-${vp.label}`);
  }
  await cancelAtComputerSize(page);
  expect(psql(`select count(*) from flow_draft where name like '${TAG}%'`).trim()).toBe('0');
  await context.close();
});

test('flow-assistant-card — each note of a draft goes on its own line, with no separator after its full stop', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const draft = {
    name: `${TAG} Pedido de bebidas`,
    definition: {
      trigger: { kind: 'event', event: 'cash_register.session.closed' },
      steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Pedir las bebidas', priority: 'medium' } }],
    },
    notes: [
      'La he puesto al cerrar la caja, con prioridad media.',
      'No he asignado la tarea a nadie; dime si quieres que lo haga.',
      'La descripción es un texto genérico.',
    ],
  };
  await openPanelAtTheDesk(page);
  await askForACard(page, `E2E-ASK flow__draft__propose ${JSON.stringify(draft)}`);
  for (const vp of CARD_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await untilStill(page);
    // `innerText` says a line break only where the browser paints one.
    expect(await card(page).innerText()).toContain(`Notas: ${draft.notes.join('\n')}`);
    await capture(page, `${KEY}-notes-${vp.label}`);
  }
  await cancelAtComputerSize(page);
  await context.close();
});

test('flow-assistant-card — changing the steps says each one in words, never how many', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const name = `${TAG} Avisar de las ventas grandes`;
  const created = await api<{ id: string }>(context, A, 'POST', '/flow/flows', {
    name,
    trigger: { kind: 'event', event: 'cash_register.session.closed' },
  });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const steps = [
    { id: 'big', kind: 'condition', when: { 'input.difference': { neq: 0 } } },
    { id: 'task', kind: 'command', operation: 'task.task.create', params: { title: 'Revisar el cierre', priority: 'medium' } },
  ];
  await openPanelAtTheDesk(page);
  await askForACard(page, `E2E-ASK flow__flow__update ${JSON.stringify({ id: created.data.id, steps })}`);
  for (const code of ['task.task.create', 'command', 'condition', 'elementos']) await expect(card(page)).not.toContainText(code);
  await seenUnder(KEY)(page, literally(`Cambiar en Automatizaciones: ${name} · Pasos: Diferencia distinto de 0, Crear una tarea`), 'steps');
  expect(psql(`select steps::text from flow_flow where id = '${created.data.id}'`).trim()).toBe('[]');
  await context.close();
});
