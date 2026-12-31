import { describe, expect, it } from 'vitest';

import { EUR, PAINTING as ROWS } from '../__tests__/proposals';
import { plain } from './format';
import { IMPORT_ASKS, onTheSheetNow, proposalNamed, proposalReport, SHEET_PROPOSE } from './sheetProposalTool';
import type { Changed } from './sheetProposalChanges';
import type { Proposal } from './sheetProposals';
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
const WEDDINGS = { name: 'Bodas Mar, S.L.', taxId: 'B-12345678', address: 'Calle Mayor 1', attention: 'Marta Ríos' };
const CARD = { customer_id: 'c1', customer_name: 'Bodas Mar SL', customer_tax_id: 'B12345678', customer_address: 'Calle Mayor 1, 36201 Vigo, Spain', customer_country: 'ES' };

const report = (added: Proposal[], pending = added, lines = ROWS, changed: Changed[] = []) => proposalReport({ added, changed, pending, lines, money: EUR, locale: 'es', document: 'quote' });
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

  it('takes who the document is for: their name, tax ID, address and the person it is addressed to', () => {
    expect(SHEET_PROPOSE.parameters.properties.customer).toMatchObject({
      type: 'object',
      properties: { name: { type: 'string' }, tax_id: { type: 'string' }, address: { type: 'string' }, attention: { type: 'string' } },
      required: ['name'],
    });
  });

  it('tells the model to propose an attached document whole, in the words people ask for it in English and in Spanish', () => {
    expect(IMPORT_ASKS.en.length).toBeGreaterThanOrEqual(2);
    expect(IMPORT_ASKS.es).toEqual(expect.arrayContaining(['pásame este presupuesto a la app', 'rellena la hoja con este PDF']));
    for (const ask of [...IMPORT_ASKS.en, ...IMPORT_ASKS.es]) expect(SHEET_PROPOSE.description).toContain(`«${ask}»`);
    expect(SHEET_PROPOSE.description).toMatch(/PDF, Word or Excel/);
    expect(SHEET_PROPOSE.description).toMatch(/after the terms and conditions[^.]*one annex block/i);
    expect(SHEET_PROPOSE.description).toMatch(/never keep the file/i);
    expect(SHEET_PROPOSE.description.length).toBeLessThanOrEqual(4000);
  });

  it('takes changes to what still waits: a row by its text or a block by its title, with new values or taken off', () => {
    expect(SHEET_PROPOSE.parameters.properties.change).toMatchObject({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          row: { type: 'string' },
          block: { type: 'string' },
          remove: { type: 'boolean' },
          description: { type: 'string' },
          quantity: { type: 'number' },
          price: { type: 'number' },
          tax_rate: { type: 'number' },
          title: { type: 'string' },
          body: { type: 'string' },
        },
      },
    });
    expect(SHEET_PROPOSE.description).toMatch(/change what still waits[^.]*instead of proposing it again/i);
    expect(SHEET_PROPOSE.description).toMatch(/already accepted[^.]*by hand/i);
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

  it('says a row’s rate with the sign where the language puts it', () => {
    const said = proposalReport({ added: [PAINT], pending: [PAINT], lines: ROWS, money: EUR, locale: 'en', document: 'quote' });
    expect(said.proposed[0]?.rows?.[0]).toMatchObject({ tax_rate: '21%' });
  });

  it('says the sheet’s sections and totals without the proposals, and the total once accepted', () => {
    const said = report([PAINT], [PAINT, UPKEEP]);
    expect(plainText(said.sheet)).toBe(
      plainText({ sections: [{ title: 'Painting', subtotal: '200,00 €' }], base: '200,00 €', tax: '42,00 €', total: '242,00 €', total_once_accepted: '840,95 €' }),
    );
  });

  it('says what is proposed as of now, never as what will still wait: the person settles it without telling the model', () => {
    const said = report([PAINT], [PAINT, UPKEEP]);
    expect(Object.keys(said)).toEqual(['document', 'proposed', 'sheet', 'note']);
    expect(said.note).toBe(
      'Proposed just now, and nothing is saved: the person accepts or undoes each proposal on the sheet without telling you. The totals count it only once accepted, and the quote is kept only when the person saves it on the sheet. ' +
        'This answer is no sign, in a later message, that it still waits: what the sheet holds then comes beside that message.',
    );
  });

  it('names the document open on the sheet, a quote or an invoice, never one for the other (hub#5063)', () => {
    const onInvoice = proposalReport({ added: [PAINT], pending: [PAINT], lines: ROWS, money: EUR, locale: 'es', document: 'invoice' });
    expect([report([PAINT]).document, onInvoice.document]).toEqual(['quote', 'invoice']);
    expect(onInvoice.note).toBe(
      'Proposed just now, and nothing is saved: the person accepts or undoes each proposal on the sheet without telling you. The totals count it only once accepted, and the invoice is kept only when the person saves it on the sheet. ' +
        'This answer is no sign, in a later message, that it still waits: what the sheet holds then comes beside that message.',
    );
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

  it('says the customer chosen from Customers, with what its card says, or that only the document’s name goes', () => {
    const chosen = report([{ id: 6, kind: 'customer', customer: WEDDINGS, card: CARD }]).proposed[0];
    expect(chosen).toEqual({
      where: 'the customer, at the top of the sheet',
      customer: { name: 'Bodas Mar SL', from_customers: true, tax_id: 'B12345678', address: 'Calle Mayor 1, 36201 Vigo, Spain', attention: 'Marta Ríos' },
    });
    const named = report([{ id: 7, kind: 'customer', customer: { ...WEDDINGS, attention: '' }, card: null }]).proposed[0];
    expect(named.customer).toMatchObject({ name: 'Bodas Mar, S.L.', from_customers: false, attention: '' });
    expect(named.customer?.note).toMatch(/only its name goes on the quote/i);
    expect(named.customer?.note).toContain('B-12345678');
    expect(named.customer?.note).toContain('Calle Mayor 1');
  });

  it('says what each change left: the row with its amounts as the sheet paints them, the block, or what was taken off', () => {
    const raised = { ...UPKEEP, lines: [UPKEEP.lines[0], { ...UPKEEP.lines[1], price: '50' }] } as Extract<Proposal, { kind: 'rows' }>;
    const terms = { ...TERMS, block: { ...TERMS.block, body: 'All now' } } as Extract<Proposal, { kind: 'block' }>;
    const changed: Changed[] = [
      { target: 'row', was: 'Visit', rows: raised, uid: 2 },
      { target: 'block', was: 'Terms', block: terms },
      { target: 'row', was: 'Paint', removed: true },
    ];
    const said = report([], [raised, terms], ROWS, changed);
    expect(said.proposed).toEqual([]);
    expect(plainText(said.changed)).toBe(
      plainText([
        { changed: 'row «Visit»', row: { kind: 'item', description: 'Visit', quantity: '10', price: '50,00 €', tax_rate: '21 %', amount: '500,00 €' } },
        { changed: 'block «Terms»', block: { kind: 'text', title: 'Terms', body: 'All now' } },
        { changed: 'row «Paint»', removed: true },
      ]),
    );
    expect(plainText(said.sheet.total_once_accepted)).toBe(plainText('847,00 €'));
    expect(report([PAINT]).changed).toBeUndefined();
  });
});

describe('onTheSheetNow', () => {
  const now = (waiting: Proposal[], accepted: string[] = [], undone: string[] = [], document: 'quote' | 'invoice' = 'quote') =>
    JSON.parse(plainText(onTheSheetNow({ waiting, accepted, undone, lines: ROWS, money: EUR, locale: 'es', document }))) as unknown;

  it('says what still waits, what the person accepted and undid, and the totals now and once all is accepted', () => {
    expect(now([PAINT, TERMS], ['row «Gloss»'], ['note «No tips»'])).toEqual({
      document: 'quote',
      waiting_to_be_accepted: ['row «Paint»', 'block «Terms»'],
      accepted_by_the_person: ['row «Gloss»'],
      undone_by_the_person: ['note «No tips»'],
      total: '242,00 €',
      total_once_accepted: '296,45 €',
    });
  });

  it('says that nothing waits, and only the total now', () => {
    expect(now([])).toEqual({ document: 'quote', waiting_to_be_accepted: [], accepted_by_the_person: [], undone_by_the_person: [], total: '242,00 €' });
  });

  it('says which document is open on the sheet beside each message, a quote or an invoice (hub#5063)', () => {
    expect(now([], [], [], 'invoice')).toMatchObject({ document: 'invoice' });
  });
});

describe('proposalNamed', () => {
  it('names rows by the kind and text of their first, a block by its title or first line, and a customer by its name', () => {
    expect([PAINT, UPKEEP, TERMS].map(proposalNamed)).toEqual(['row «Paint»', 'section «Upkeep», 2 rows in all', 'block «Terms»']);
    expect(proposalNamed({ ...TERMS, block: { ...TERMS.block, title: '', body: 'Half now\nHalf later' } })).toBe('block «Half now»');
    expect(proposalNamed({ id: 6, kind: 'customer', customer: WEDDINGS, card: CARD })).toBe('customer «Bodas Mar SL»');
    expect(proposalNamed({ id: 7, kind: 'customer', customer: WEDDINGS, card: null })).toBe('customer «Bodas Mar, S.L.»');
  });
});
