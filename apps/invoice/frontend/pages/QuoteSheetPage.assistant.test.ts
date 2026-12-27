// The quote's sheet and the assistant (INVOICE-F40): while it can be written, the page offers the assistant its tool; what
// the assistant proposes waits on the sheet out of the total until accepted or undone, proposing sends nothing, and
// «Save» keeps what was accepted. Whoever only looks, an answered quote and a sheet not yet painted offer nothing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { customerRow, DETAIL } from '../../../customer/frontend/__tests__/fixtures';
import { business, click, flush, type MountOptions, mountInvoice, OWNER, page } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import { NO_TEMPLATES } from '../__tests__/template';
import { carried, forgetPageTools, offered, proposeOnPage } from '../__tests__/page-tools';
import SheetLineRow from '../components/SheetLineRow.vue';
import { plain } from '../lib/format';
import type { QuoteLineOut, QuoteOut } from '../operations/quotes';
import QuoteSheetPage from './QuoteSheetPage.vue';

vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/page-tools')).componentsCatchingPageTools(importOriginal));

const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const LOOKER = withMenu('invoice', { ...OWNER, permissions: ['invoice.view_invoice', 'invoice.view_quote'] });
const CREATE = '/api/invoice/quotes';
const UPDATE = '/api/invoice/quotes/update';

const row = (position: number, kind: QuoteLineOut['kind'], description: string): QuoteLineOut =>
  kind === 'item'
    ? { ...QUOTE.lines[0], position, description, quantity: '2.000', unit_price: '10000.00', base_amount: 20000, tax_amount: 4200, total_amount: 24200 }
    : { ...QUOTE.lines[0], position, kind, description, quantity: '0.000', unit_price: '0.00', tax_rate: '0.00', base_amount: 0, tax_amount: 0, total_amount: 0 };
/** A saved draft with the section «Painting» and its walls, then the section «Upkeep», empty. */
const SECTIONS: QuoteOut = { ...QUOTE, status: 'draft', customer_id: null, lines: [row(1, 'section', 'Painting'), row(2, 'item', 'Walls'), row(3, 'section', 'Upkeep')] };

beforeEach(forgetPageTools);

async function setup(id?: string, options: MountOptions & { quote?: QuoteOut; templates?: boolean } = {}) {
  const m = await mountInvoice(QuoteSheetPage, { path: id ? `/invoice/quotes/${id}` : '/invoice/quotes/new', props: id ? { id } : {}, session: MAKER, ...options });
  await m.live();
  await m.result('base.business.get', business());
  await m.result('invoice.quote.line_defaults', { tax_rate: '21.00' });
  if (!id && options.templates !== false) await m.result('invoice.template.list', NO_TEMPLATES);
  if (id) await m.result('invoice.quote.get', options.quote ?? { ...QUOTE, status: 'draft', customer_id: null });
  await flush();
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, text };
}

type Sent = { lines: { description: string }[]; blocks: unknown[] };

/** Accepts the first proposal and saves the new quote: what «Save» sent to make it. */
async function acceptAndSave(s: Awaited<ReturnType<typeof setup>>): Promise<Sent> {
  await click(s.find('sheet-proposal-1-accept').element);
  s.answerBy({ [CREATE]: [200, { ...QUOTE, id: 'q9', status: 'draft' }] });
  await click(s.find('quote-sheet-save').element);
  await flush();
  return s.sent().find((sent) => sent.path === CREATE)?.body as Sent;
}

describe('QuoteSheetPage and the assistant', () => {
  it('offers its tool, and what it proposes waits on the sheet out of the total until accepted, sending nothing', async () => {
    const s = await setup();
    expect(offered()).toEqual(['invoice_sheet_propose']);
    expect(proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] })).toMatchObject({ proposed: [{ where: 'at the end of the table' }] });
    await flush();
    expect(s.text('sheet-proposal-1-row-1')).toContain('Paint');
    expect(s.text('sheet-totals-total')).toMatch(/€0\.00$/);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
    expect(s.text('sheet-totals-total')).toMatch(/€54\.45$/);
    expect(s.sent()).toEqual([]);
  });

  it('the next turn hears what the person accepted and undid on the sheet, and that nothing waits any more', async () => {
    const s = await setup();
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
      'Waiting: nothing. Accepted, now part of the document: row «Paint». Undone, taken off the sheet: note «No tips». Its total is €54.45 now.',
    );
  });

  it('«Save» keeps what was accepted and not what still waits', async () => {
    const s = await setup();
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }] });
    proposeOnPage({ rows: [{ description: 'Gloss', price: 10 }], blocks: [{ title: 'Terms', body: 'Half now' }] });
    await flush();
    const body = await acceptAndSave(s);
    expect(body.lines.map((line) => line.description)).toEqual(['Work', 'Paint']);
    expect(body.blocks).toEqual([]);
  });

  it('proposes who a document is for as the card of Customers that is them, and «Save» keeps it with who it is addressed to', async () => {
    const s = await setup();
    s.answerBy({
      '/api/customer/customers': [200, page([customerRow('c1', 'Marta Ríos', { company_name: 'Bodas Mar SL', tax_id: 'B12345678' })])],
      '/api/customer/customers/detail': [200, { ...DETAIL, id: 'c1', name: 'Marta Ríos', company_name: 'Bodas Mar SL', tax_id: 'B12345678', address: 'Calle Mayor 1', postal_code: '36201', city: 'Vigo' }],
    });
    const said = await proposeOnPage({ customer: { name: 'Bodas Mar, S.L.', tax_id: 'B-12345678', attention: 'Marta Ríos' }, rows: [{ description: 'Paint', price: 45 }] });
    expect(said).toMatchObject({ proposed: [{ rows: [{ description: 'Paint' }] }, { customer: { name: 'Bodas Mar SL', from_customers: true } }] });
    await flush();
    expect(s.text('sheet-proposal-2-customer')).toContain('Calle Mayor 1, 36201 Vigo');
    expect((s.find('sheet-customer-name').element as HTMLInputElement).value).toBe('');
    await click(s.find('sheet-proposal-2-accept').element);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect((s.find('sheet-customer-name').element as HTMLInputElement).value).toBe('Bodas Mar SL');
    expect(s.text('sheet-customer-details')).toContain('B12345678');
    expect((s.find('sheet-contact').element as HTMLInputElement).value).toBe('Marta Ríos');
    await s.find('sheet-row-1-description').setValue('Work');
    await s.find('sheet-row-1-price').setValue('40');
    s.answerBy({ [CREATE]: [200, { ...QUOTE, id: 'q9', status: 'draft' }] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    expect(s.sent().find((sent) => sent.path === CREATE)?.body).toMatchObject({ customer_id: 'c1', customer_name: 'Bodas Mar SL', customer_contact: 'Marta Ríos' });
    expect(s.sent().filter((sent) => sent.method !== 'GET').map((sent) => sent.path)).toEqual([CREATE]);
  });

  it('the blank item a new sheet starts with does not stop «Save» from keeping what was accepted', async () => {
    const s = await setup();
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }, { description: 'Gloss', price: 10 }] });
    await flush();
    const body = await acceptAndSave(s);
    expect(s.find('quote-sheet-failure').exists()).toBe(false);
    expect(body.lines.map((line) => line.description)).toEqual(['Paint', 'Gloss']);
  });

  it('rows proposed for a section of a new sheet still wait in it after «Save» leaves its blank item out', async () => {
    const s = await setup();
    await s.find('sheet-customer-name').setValue('Bodas Mar');
    proposeOnPage({ rows: [{ kind: 'section', description: 'Painting' }, { description: 'Walls', price: 45 }, { kind: 'section', description: 'Upkeep' }] });
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }], section: 'Painting' });
    const saved = { ...SECTIONS, id: 'q9' };
    s.answerBy({ [CREATE]: [200, saved] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    await click(s.find('sheet-proposal-2-accept').element);
    await click(s.find('quote-sheet-save').element);
    await flush();
    // Without a router outlet the page stays on «new», so the second «Save» makes it again: what it sends is what counts.
    const sent = s.sent().filter((call) => call.path === CREATE || call.path === UPDATE);
    const lines = (sent.at(-1)?.body as { lines: { description: string }[] }).lines;
    expect([sent.length, ...lines.map((line) => line.description)]).toEqual([2, 'Painting', 'Walls', 'Paint', 'Upkeep']);
  });

  it('rows proposed for a section still wait in it after «Save», though rows were moved before saving', async () => {
    const s = await setup('q1', { quote: SECTIONS });
    const raiseUpkeep = async () => {
      s.wrapper.findAllComponents(SheetLineRow).find((painted) => painted.props('line').description === 'Upkeep')?.vm.$emit('act', 'up');
      await flush();
    };
    await raiseUpkeep();
    await raiseUpkeep();
    proposeOnPage({ rows: [{ description: 'Paint', price: 45 }], section: 'Painting' });
    const saved = { ...SECTIONS, lines: [row(1, 'section', 'Upkeep'), row(2, 'section', 'Painting'), row(3, 'item', 'Walls')] };
    s.answerBy({ [UPDATE]: [200, saved] });
    await click(s.find('quote-sheet-save').element);
    await flush();
    await s.result('invoice.quote.get', saved, {}, 2);
    await flush();
    await click(s.find('sheet-proposal-1-accept').element);
    await click(s.find('quote-sheet-save').element);
    await flush();
    const sent = s.sent().filter((call) => call.path === UPDATE);
    const lines = (sent.at(-1)?.body as { lines: { description: string }[] }).lines;
    expect([sent.length, ...lines.map((line) => line.description)]).toEqual([2, 'Upkeep', 'Painting', 'Walls', 'Paint']);
  });

  it('its payment terms are the business’s, as «+» fills them', async () => {
    const s = await setup();
    expect(() => proposeOnPage({ blocks: [{ kind: 'payment' }] })).toThrowError('the business has no payment details');
    await s.result('invoice.quote.issuer', { configured: true, payment_method: 'Bank transfer', payment_iban: '' });
    proposeOnPage({ blocks: [{ kind: 'payment' }] });
    await flush();
    expect(s.text('sheet-proposal-1-block-text')).toBe('Bank transfer');
  });

  it('a saved draft offers it too', async () => {
    await setup('q1');
    expect(offered()).toEqual(['invoice_sheet_propose']);
  });

  it('offers nothing to whoever only looks, on an answered quote, or before the sheet is painted', async () => {
    await setup(undefined, { session: LOOKER, templates: false });
    expect(offered()).toEqual([]);
    for (const status of ['accepted', 'rejected', 'invoiced'] as const) {
      forgetPageTools();
      await setup('q1', { quote: { ...QUOTE, status, customer_id: null, decided_at: '2026-11-25T09:30:00Z' } });
      expect(offered(), status).toEqual([]);
    }
    forgetPageTools();
    await setup(undefined, { templates: false });
    expect(offered()).toEqual([]);
  });
});
