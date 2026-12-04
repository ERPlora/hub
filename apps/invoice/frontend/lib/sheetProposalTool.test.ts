import { describe, expect, it } from 'vitest';

import type { DraftLine } from '../components/lines';
import { plain } from './format';
import { proposalReport, SHEET_PROPOSE } from './sheetProposalTool';
import type { Proposal } from './sheetProposals';

const EUR = { currency: 'EUR', decimals: 2 };
const ROWS: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Painting', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Walls', quantity: '2', price: '100', taxRate: '21' },
];
const PAINT: Proposal = {
  id: 1,
  kind: 'rows',
  section: null,
  lines: [{ uid: 1, kind: 'item', description: 'Paint', quantity: '1', price: '45', taxRate: '21' }],
};
const UPKEEP: Proposal = {
  id: 2,
  kind: 'rows',
  section: null,
  lines: [
    { uid: 1, kind: 'section', description: 'Upkeep', quantity: '', price: '', taxRate: '' },
    { uid: 2, kind: 'item', description: 'Visit', quantity: '10', price: '45', taxRate: '21' },
  ],
};
const TERMS: Proposal = { id: 3, kind: 'block', place: 'after', block: { uid: 0, kind: 'text', title: 'Terms', body: 'Half now' } };

const report = (added: Proposal[], pending = added, lines = ROWS) => proposalReport({ added, pending, lines, money: EUR, locale: 'es' });
const plainText = (value: unknown) => plain(JSON.stringify(value));

describe('SHEET_PROPOSE', () => {
  it('is named as a page’s tool and none of erplora.com’s, with its arguments an object', () => {
    expect(SHEET_PROPOSE.name).toMatch(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/);
    expect(['current_datetime', 'currency_rate', 'web_search']).not.toContain(SHEET_PROPOSE.name);
    expect(SHEET_PROPOSE.parameters).toMatchObject({ type: 'object', properties: { rows: { type: 'array' }, section: { type: 'string' }, blocks: { type: 'array' } } });
  });

  it('tells the model that nothing is saved and that it asks what it does not understand', () => {
    expect(SHEET_PROPOSE.description).toMatch(/nothing is saved/i);
    expect(SHEET_PROPOSE.description).toMatch(/ask the person/i);
  });
});

describe('proposalReport', () => {
  it('says each row proposed and where, with its amounts as the sheet paints them', () => {
    const said = report([PAINT]);
    expect(plainText(said.proposed)).toBe(
      plainText([
        { where: 'at the end of the table, in section «Painting»', rows: [{ kind: 'item', description: 'Paint', quantity: '1', price: '45,00 €', tax_rate: '21 %', amount: '45,00 €' }] },
      ]),
    );
  });

  it('says the sheet’s sections and totals without the proposals, and the total once accepted', () => {
    const said = report([PAINT], [PAINT, UPKEEP]);
    expect(plainText(said.sheet)).toBe(
      plainText({ sections: [{ title: 'Painting', subtotal: '200,00 €' }], base: '200,00 €', tax: '42,00 €', total: '242,00 €', total_once_accepted: '840,95 €' }),
    );
    expect(said.waiting).toMatch(/nothing is saved/i);
    expect(said.proposals_waiting).toBe(2);
  });

  it('names a new section, a section asked for and the end of a table without sections', () => {
    expect(report([UPKEEP]).proposed[0].where).toBe('at the end of the table, as a new section');
    expect(report([{ ...PAINT, section: 1 }]).proposed[0].where).toBe('at the end of section «Painting»');
    expect(report([PAINT], [PAINT], [ROWS[1]]).proposed[0].where).toBe('at the end of the table');
    expect(report([UPKEEP]).proposed[0].rows?.[0]).toEqual({ kind: 'section', description: 'Upkeep' });
  });

  it('says where each block goes and what it says', () => {
    const said = report([TERMS, { ...TERMS, id: 4, place: 'before' }, { id: 5, kind: 'block', place: 'end', block: { uid: 0, kind: 'annex', title: 'Plan', body: 'Rooms' } }]);
    expect(said.proposed).toEqual([
      { where: 'under the totals', block: { kind: 'text', title: 'Terms', body: 'Half now' } },
      { where: 'above the table', block: { kind: 'text', title: 'Terms', body: 'Half now' } },
      { where: 'at the end of the document, as an annex', block: { kind: 'annex', title: 'Plan', body: 'Rooms' } },
    ]);
  });
});
