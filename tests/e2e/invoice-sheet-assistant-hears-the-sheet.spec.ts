// What the assistant hears of a quote's sheet at each turn (INVOICE-F40), in Chrome. On a new quote it proposes
// «Pintura», which is accepted on the sheet, then a note, which is undone there: the requests that follow say that
// «Pintura» was accepted, that the note was undone and that nothing waits any more, and the turn that proposes never says
// that what it proposes was already there. The quote is never saved.
// flow: INVOICE-F40
import { expect, test } from '@playwright/test';

import { ask } from './assistant-panel';
import { closePanel, openNewQuote, quoteSheet as sheet, TOOL } from './invoice-sheet-proposals';
import { asks, type Body, call, playedTurn, says } from './played-turn';
import { openAssistant } from './topbar';

const NOTE = 'El precio no incluye la propina del personal.';

/** What a request of the assistant carries of the sheet: what waits, what was accepted and what was undone. */
function heard(body: Body | undefined) {
  const now = body?.page_now?.[TOOL];
  return [now?.waiting_to_be_accepted, now?.accepted_by_the_person, now?.undone_by_the_person];
}

test('the next turn hears what was accepted and undone on the sheet, and that nothing waits any more', async ({ page }) => {
  const turn = playedTurn(page);
  await openNewQuote(page);

  await openAssistant(page);
  turn.script.push(asks(call('p1', TOOL, { rows: [{ description: 'Pintura', price: 45 }] })), says('He propuesto «Pintura».'));
  await ask(page, 'Añade una partida de pintura de 45 €.');
  expect(turn.bodies.slice(0, 2).map(heard)).toEqual([[[], [], []], [[], [], []]]);
  await closePanel(page);
  await sheet(page).locator('[data-testid=sheet-proposal-1-accept]').click();
  await expect(sheet(page).locator('[data-testid=sheet-proposal-1]')).toHaveCount(0);

  await openAssistant(page);
  turn.script.push(asks(call('p2', TOOL, { rows: [{ kind: 'note', description: NOTE }] })), says('He propuesto la nota.'));
  await ask(page, 'Pon una nota: el precio no incluye la propina del personal.');
  expect(turn.bodies.slice(2, 4).map(heard)).toEqual([[[], ['row «Pintura»'], []], [[], ['row «Pintura»'], []]]);
  await closePanel(page);
  await sheet(page).locator('[data-testid=sheet-proposal-2-undo]').click();
  await expect(sheet(page).locator('[data-testid=sheet-proposal-2]')).toHaveCount(0);

  await openAssistant(page);
  turn.script.push(says('No queda nada pendiente de aceptar.'));
  await ask(page, '¿Queda algo pendiente de aceptar en la hoja?');
  expect(heard(turn.bodies[4])).toEqual([[], ['row «Pintura»'], [`note «${NOTE}»`]]);
  expect(JSON.stringify(turn.bodies[4]?.messages)).not.toMatch(/proposals_waiting|undone_by_the_person/);
});
