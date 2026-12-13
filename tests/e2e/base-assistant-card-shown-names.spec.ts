// flow: assistant-card (BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17)
// The card names by its name what it used to show as a code or a position: the day the week starts on and the
// suggestion that comes chosen as their screens say them, a professional's colour beside its swatch as her form paints
// it, a table set aside without the reference the assistant makes up for it, and a change of when an automation starts
// as the list says it. Each card is cancelled: nothing changes. The table set aside is one the test makes, with its
// zone: the card names a table it finds, and draws nothing for one that does not exist.
import { type BrowserContext, expect, test } from '@playwright/test';

import { askedFor, seenUnder } from './assistant-card-helpers';
import { card, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { api } from './hub-api';
import { panelSpec } from './provider-helpers';
import { A } from './stack';

panelSpec();

const seenAtEachSize = seenUnder('FIX-HUB-2654-CARD-SHOWN-NAMES');

async function made(context: BrowserContext, path: string, body: unknown): Promise<string> {
  const answer = await api<{ id: string }>(context, A, 'POST', path, body);
  expect(answer.status, `${path}: ${JSON.stringify(answer.data)}`).toBe(201);
  return answer.data.id;
}

async function gone(context: BrowserContext, path: string, id: string): Promise<void> {
  const answer = await api(context, A, 'POST', path, { id });
  expect(answer.status, `${path}: ${JSON.stringify(answer.data)}`).toBe(200);
}

test('BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17 — in Spanish the card names what used to be a code', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['schedule', 'sale', 'cash_register', 'tip', 'staff', 'table', 'task', 'flow']);
  const zone = `E2E Sala ${String(Date.now() % 100_000_000).padStart(8, '0')}`;
  const zoneId = await made(context, '/table/zones', { name: zone });
  const tableId = await made(context, '/table/tables', { zone_id: zoneId, number: '12', capacity: 4 });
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
  const held = `en Mesas: Mesa: 12 (${zone}) · Zona: ${zone} · Desde: 27 nov 2026, 21:00 · Hasta: 27 nov 2026, 23:00 · Comensales: 2 · Nombre: Pedro`;
  await seenAtEachSize(page, new RegExp(held.replace(/[()]/g, '\\$&')), 'hold');

  await askedFor(page, 'flow__flow__update', { flow: 'E2E Felicitar cumpleaños', trigger: { kind: 'schedule', every: 'day', time: '10:00' } });
  await seenAtEachSize(page, /Cambiar en Automatizaciones: .*Arranca con: Todos los días a las 10:00/, 'trigger');

  await gone(context, '/table/tables/delete', tableId);
  await gone(context, '/table/zones/delete', zoneId);
  await leave(context, turnedOn);
});
