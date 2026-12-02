// flow: assistant-card (BASE-F97 SALE-F20 TABLE-F02 FLOW-F33)
// The card says what is new when nothing sent says which: a check with nothing on it, as the till calls one, and a
// table, as its window is titled. And turning on an automation an app brings says each thing it will be allowed to do.
// Each card is cancelled: nothing changes.
import { expect, test } from '@playwright/test';

import { askedFor, literally, seenUnder } from './assistant-card-helpers';
import { card, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { panelSpec } from './provider-helpers';

panelSpec();

const seenAtEachSize = seenUnder('FIX-HUB-2654-CARD-NEW');

test('BASE-F97 SALE-F20 TABLE-F02 FLOW-F33 — in Spanish the card says what is new and what an automation may do', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, ['sale', 'table', 'appointment', 'task', 'flow']);
  await openPanelInSpanish(page);

  await askedFor(page, 'sale__order__open', {});
  await seenAtEachSize(page, literally('Abrir en Ventas / TPV: Cuenta nueva, vacía y sin mesa ni título'), 'check');

  await askedFor(page, 'sale__order__open', { label: 'E2E Ana' });
  await seenAtEachSize(page, /Abrir en Ventas \/ TPV: E2E Ana/, 'titled-check');

  await askedFor(page, 'table__table__create', {});
  await seenAtEachSize(page, literally('Crear en Mesas: Nueva mesa'), 'table');

  await askedFor(page, 'flow__recipe__enable', { recipe: 'appointment/customer_cancelled' });
  await expect(card(page)).not.toContainText(/\d+ elementos?/);
  await seenAtEachSize(page, /Lo que podrá hacer, y por qué: Crear una tarea — /, 'permissions');

  await leave(context, turnedOn);
});
