// flow: assistant-card (BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17)
// The card names by its name what it used to show as a code or a position: the day the week starts on and the
// suggestion that comes chosen as their screens say them, a professional's colour beside its swatch as her form paints
// it, a table set aside without the reference the assistant makes up for it, and a change of when an automation starts
// as the list says it. Each card is cancelled: nothing changes.
import { copyFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { VIEWPORTS } from './assistant-card-helpers';
import { askForACard, cancel, captureStill, card, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { horizontalOverflow, shot } from './helpers';
import { panelSpec } from './provider-helpers';

panelSpec();

const KEY = 'FIX-HUB-2654-CARD-SHOWN-NAMES';

/** The card at each size, whole and without a horizontal scroll, saved as `name`; also in the run's own output. */
async function seenAtEachSize(page: Page, line: RegExp, name: string): Promise<void> {
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await expect(card(page)).toContainText(line);
    expect(await horizontalOverflow(page)).toBe(0);
    await captureStill(page, `${KEY}-${name}-${vp.label}`);
    copyFileSync(shot(`${KEY}-${name}-${vp.label}`), test.info().outputPath(`${KEY}-${name}-${vp.label}.png`));
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await cancel(page);
}

async function askedFor(page: Page, tool: string, data: Record<string, unknown>): Promise<void> {
  await askForACard(page, `E2E-ASK ${tool} ${JSON.stringify(data)}`);
}

test('BASE-F97 SCHEDULE-F08 TIP-F01 STAFF-F02 TABLE-F30 FLOW-F17 — in Spanish the card names what used to be a code', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['schedule', 'sale', 'cash_register', 'tip', 'staff', 'table', 'task', 'flow']);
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
    zone: 'Sala',
    source_ref: 'hold-mesa12-2026-11-27-2100-pedro',
    held_from: '2026-11-27T21:00:00+01:00',
    held_until: '2026-11-27T23:00:00+01:00',
    party_size: 2,
    label: 'Pedro',
  };
  await askedFor(page, 'table__hold__place', hold);
  await expect(card(page)).not.toContainText('hold-mesa12');
  await seenAtEachSize(page, /en Mesas: Mesa: 12 · Zona: Sala · Desde: 27 nov 2026, 21:00 · Hasta: 27 nov 2026, 23:00 · Comensales: 2 · Nombre: Pedro/, 'hold');

  await askedFor(page, 'flow__flow__update', { flow: 'E2E Felicitar cumpleaños', trigger: { kind: 'schedule', every: 'day', time: '10:00' } });
  await seenAtEachSize(page, /Cambiar en Automatizaciones: .*Arranca con: Todos los días a las 10:00/, 'trigger');

  await leave(context, turnedOn);
});
