// What the tests of both sheets check of the assistant's next turn: «Paint» proposed and accepted on the sheet, then a
// note proposed and undone there.
import { expect } from 'vitest';

import { plain } from '../lib/format';
import type { SheetDocument } from '../lib/sheetProposalTool';
import { click, flush, type MountedInvoice } from './mount-invoice';
import { offered, proposeOnPage, saidOfPage } from './page-tools';

/** Accepts «Paint» and undoes the note «No tips» on the sheet of `s`, then checks what the next turn carries of it:
 *  the `document` open, what was accepted and undone, that nothing waits, and its `total`. */
export async function expectNextTurnHearsSettled(s: Pick<MountedInvoice, 'find'>, total: string, document: SheetDocument): Promise<void> {
  proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
  await flush();
  await click(s.find('sheet-proposal-1-accept').element);
  proposeOnPage({ rows: [{ kind: 'note', description: 'No tips' }] });
  await flush();
  await click(s.find('sheet-proposal-2-undo').element);
  await flush();
  expect([offered(), s.find('sheet-proposal-2').exists()]).toEqual([['invoice_sheet_propose'], false]);
  expect(JSON.parse(plain(JSON.stringify(saidOfPage())))).toEqual({
    document,
    waiting_to_be_accepted: [],
    accepted_by_the_person: ['row «Paint»'],
    undone_by_the_person: ['note «No tips»'],
    total,
  });
}
