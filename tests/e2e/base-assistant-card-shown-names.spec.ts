// flow: assistant-card (BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17)
// The card names by its name what it used to show as a code or a position: the day the week starts on and the
// suggestion that comes chosen as their screens say them, a professional's colour beside its swatch as her form paints
// it, a table set aside without the reference the assistant makes up for it, and a change of when an automation starts
// as the list says it. Each card is cancelled: nothing changes. The table, with its zone, and the automation are the
// test's own: a card names a record it finds, and draws nothing for one that does not exist.
import { expect, test } from '@playwright/test';

import { askedFor, literally, seenUnder } from './assistant-card-helpers';
import { card, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { panelSpec } from './provider-helpers';
import { zoneWithTable } from './table-zone';

panelSpec();

const seenAtEachSize = seenUnder('FIX-HUB-2654-CARD-SHOWN-NAMES');

test('BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17 — in Spanish the card names what used to be a code', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['schedule', 'sale', 'cash_register', 'tip', 'staff', 'table', 'task', 'flow']);
  const stamp = String(Date.now() % 100_000_000).padStart(8, '0');
  const zone = `E2E Sala ${stamp}`;
  const table = await zoneWithTable(context, zone, '12');
  const birthdays = `E2E Felicitar cumpleaños ${stamp}`;
  await manualFlow(context, birthdays, [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Felicitar' } }], []);
  await openPanelInSpanish(page);

  await askedFor(page, 'staff__member__create', { first_name: 'E2E Ana', last_name: 'Martín', color: '#800080' });
  await expect(card(page)).toContainText(/Color: #800080/);
  const swatch = card(page).locator('.assistant-confirm-swatch');
  await expect(swatch).toHaveCount(1);
  await expect(swatch).toHaveAttribute('aria-hidden', 'true');
  expect(await swatch.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe('rgb(128, 0, 128)');
  await seenAtEachSize(page, /Crear en Personal: .*Color: #800080/, 'colour');

  await askedFor(page, 'schedule__settings__update', { week_starts_on: 1 });
  await seenAtEachSize(page, /Cambiar en Horarios: La semana empieza: Lunes/, 'week');

  await askedFor(page, 'tip__settings__update', { preselected: 1 });
  await seenAtEachSize(page, /Cambiar en Propinas: Sugerencia marcada: Sugerencia 1/, 'tip');

  const hold = {
    table: '12',
    zone,
    source_ref: 'hold-mesa12-2026-11-27-2100-pedro',
    held_from: '2026-11-27T21:00:00+01:00',
    held_until: '2026-11-27T23:00:00+01:00',
    party_size: 2,
    label: 'Pedro',
  };
  await askedFor(page, 'table__hold__place', hold);
  await expect(card(page)).not.toContainText('hold-mesa12');
  const held = `en Mesas: 12 (${zone}) · Zona: ${zone} · Desde: 27 nov 2026, 21:00 · Hasta: 27 nov 2026, 23:00 · Comensales: 2 · Nombre: Pedro`;
  await seenAtEachSize(page, literally(held), 'hold');

  await askedFor(page, 'flow__flow__update', { flow: birthdays, trigger: { kind: 'schedule', every: 'day', time: '10:00' } });
  await seenAtEachSize(page, /Cambiar en Automatizaciones: .*Arranca con: Todos los días a las 10:00/, 'trigger');

  await table.gone();
  deleteFlowsNamed(birthdays);
  await leave(context, turnedOn);
});
