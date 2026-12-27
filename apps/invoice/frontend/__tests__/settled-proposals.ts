// What the tests of both sheets check of the assistant's next turn: «Paint» proposed and accepted on the sheet, then a
// note proposed and undone there.
import { expect } from 'vitest';

import { plain } from '../lib/format';
import { click, flush, type MountedInvoice } from './mount-invoice';
import { carried, proposeOnPage } from './page-tools';

/** Accepts «Paint» and undoes the note «No tips» on the sheet of `s`, then checks what the next turn carries of it:
 *  what was accepted and undone, that nothing waits, and its `total`. */
export async function expectNextTurnHearsSettled(s: Pick<MountedInvoice, 'find'>, total: string): Promise<void> {
  proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
  await flush();
  await click(s.find('sheet-proposal-1-accept').element);
  proposeOnPage({ rows: [{ kind: 'note', description: 'No tips' }] });
  await flush();
  await click(s.find('sheet-proposal-2-undo').element);
  await flush();
  const [tool] = carried();
  expect([tool.name, s.find('sheet-proposal-2').exists()]).toEqual(['invoice_sheet_propose', false]);
  expect(plain(tool.description)).toContain(
    `Waiting: nothing. Accepted, now part of the document: row «Paint». Undone, taken off the sheet: note «No tips». Its total is ${total} now.`,
  );
}
