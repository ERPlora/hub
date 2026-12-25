// In English the customer's proof of purchase is a «receipt», as the till's button that chooses it says, and the
// printer it comes out of a «receipt printer». «Ticket» stays in the figures («Tickets», «Average ticket») and in the
// code of the series TICKET.
import { expect, it } from 'vitest';

import en from '../locale/en.json';

const STAYS = ['series.form.codeHint', 'revenue.tickets', 'revenue.report.average'];

function texts(node: object, path: string[] = []): [string, string][] {
  return Object.entries(node).flatMap(([key, value]): [string, string][] =>
    typeof value === 'string' ? [[[...path, key].join('.'), value]] : texts(value as object, [...path, key]),
  );
}

it('no text of Invoicing calls the customer’s receipt a ticket', () => {
  const said = texts(en.invoice).filter(([, text]) => /\btickets?\b/i.test(text));
  expect(said.map(([key]) => key).sort()).toEqual([...STAYS].sort());
});
