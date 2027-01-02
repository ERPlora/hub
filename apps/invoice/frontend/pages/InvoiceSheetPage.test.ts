// The sheet of a new manual invoice as a page (INVOICE-F03, F38): the quote's sheet with what an invoice says besides
// (its series, its dates, its payment details, its recipient and its IRPF withholding), «Issue invoice» that issues it
// and opens it, what an invoice needs before anything is sent, a ticket series without withholding, the refusals said
// where they belong and Back asking before what was written is lost. Opened from an accepted quote (INVOICE-F35), it starts
// with what the quote says, all of it written there, and «Issue invoice» converts the quote with the sheet as it is.
import { toastSuccess, unsavedOn } from '@erplora/ui/shell';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { expectWindowSaysMoneyUnreadable } from '../../../../base/frontend/__tests__/save-waits-for-money';
import { CREATED, DEFAULTS, ISSUE, RECIPIENT, SeriesSelectStub } from '../__tests__/invoice-create';
import { ACCEPTED, readySheet, setupQuoteSheet, setupSheet } from '../__tests__/invoice-sheet';
import { errorFrame, flush, JAPANESE, POLISH, subId } from '../__tests__/mount-invoice';
import BlockInserter from '../components/BlockInserter.vue';
import InvoiceDateFields from '../components/InvoiceDateFields.vue';
import PaymentDetailsFields from '../components/PaymentDetailsFields.vue';
import RecipientFields from '../components/RecipientFields.vue';
import { blankLine, type DraftLine } from '../components/lines';
import SheetBody from '../components/SheetBody.vue';
import SheetLinesEditor from '../components/SheetLinesEditor.vue';
import SheetParties from '../components/SheetParties.vue';
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import WithholdingSelect from '../components/WithholdingSelect.vue';

/** What a question of the sheet answers. */
const asked = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, asked),
);
beforeEach(() => asked.mockReset());

describe('InvoiceSheetPage: a new invoice on its sheet', () => {
  it('opens a blank «Invoice» without a number yet, with its series, its dates and its payment details, one item and «Issue invoice»', async () => {
    const s = await setupSheet();
    expect(s.text('sheet-heading')).toBe('Invoice');
    expect(s.text('sheet-number')).toBe('—');
    expect(s.find('series-select-stub').exists()).toBe(true);
    expect(s.wrapper.findComponent(InvoiceDateFields).exists()).toBe(true);
    expect(s.wrapper.findComponent(PaymentDetailsFields).exists()).toBe(true);
    expect([s.find('sheet-date').exists(), s.find('sheet-valid-until').exists()]).toEqual([false, false]);
    expect(s.wrapper.findAll('.sheet-row--item')).toHaveLength(1);
    expect(s.text('invoice-sheet-issue')).toBe('Issue invoice');
  });

  it('a ticket series heads it «Simplified invoice»', async () => {
    const s = await setupSheet();
    await s.choose('TICKET', 'F2');
    expect(s.text('sheet-heading')).toBe('Simplified invoice');
  });

  it('adds up what is typed, and the withholding chosen comes off what is paid, not off the total', async () => {
    const s = await readySheet();
    expect(s.text('sheet-totals-total')).toMatch(/€121\.00$/);
    expect(s.find('sheet-totals-withholding').exists()).toBe(false);
    await s.withhold(15);
    expect(s.text('sheet-totals-total')).toMatch(/€121\.00$/);
    expect(s.text('sheet-totals-withholding')).toMatch(/^IRPF withholding 15%.*-€15\.00$/);
    expect(s.text('sheet-totals-payable')).toMatch(/€106\.00$/);
  });

  it('the «+» between the blocks offers no payment terms: the payment is the invoice’s own', async () => {
    const s = await setupSheet();
    const inserters = s.wrapper.findAllComponents(BlockInserter);
    expect(inserters.length).toBeGreaterThan(0);
    expect(inserters.map((inserter) => inserter.props('payment'))).not.toContain(true);
  });
});

describe('InvoiceSheetPage: left with what was written discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await setupSheet();
    const row = () => s.wrapper.findComponent(SheetLinesEditor).props('lines')[0].description;
    return { ...s, change: () => s.line('Discarded', '100'), shown: row };
  }, 'a new invoice opens blank again');
});

describe('InvoiceSheetPage: «Issue invoice»', () => {
  it('issues what was written, says so and opens the issued invoice', async () => {
    const s = await readySheet();
    await s.find('sheet-contact').setValue('Ana Pérez');
    await s.withhold(15);
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.issue();
    expect(s.issuedBodies()).toEqual([
      {
        series_code: 'FACT',
        customer_name: 'Talleres Pérez SL',
        customer_tax_id: 'B12345674',
        customer_address: 'Calle Luna 3',
        customer_country: '',
        customer_id_type: '',
        withholding_rate: 15,
        customer_contact: 'Ana Pérez',
        notes: '',
        blocks: [],
        lines: [{ description: 'Course', quantity: '1', unit_price: 10000, tax_rate: '21' }],
        attempt_key: expect.stringMatching(/^invoice-[\w-]{36}$/),
      },
    ]);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
    expect(s.holds()).toBe(false);
  });

  it('an invoice (F1) says under each field what it needs, and sends nothing', async () => {
    const s = await setupSheet();
    await s.choose('FACT', 'F1');
    await s.line('Course', '100');
    await s.issue();
    expect(s.issuedBodies()).toEqual([]);
    expect(s.text('invoice-sheet-failure')).toContain('Some parts of the invoice are not complete yet.');
    expect(s.fieldErrors()).toEqual({
      customer_name: 'Enter the customer’s name or choose their card.',
      customer_tax_id: 'An invoice needs the customer’s tax ID.',
      customer_address: 'An invoice needs the customer’s address.',
    });
  });

  it('a ticket series asks for no customer and no withholding: the rate chosen before is not sent', async () => {
    const s = await setupSheet();
    await s.choose('FACT', 'F1');
    await s.withhold(15);
    await s.choose('TICKET', 'F2');
    expect(s.wrapper.findComponent(WithholdingSelect).exists()).toBe(false);
    expect(s.find('sheet-totals-withholding').exists()).toBe(false);
    await s.line('Haircut', '20');
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.issue();
    const [sent] = s.issuedBodies();
    expect(sent).toMatchObject({ series_code: 'TICKET', customer_name: '' });
    expect(sent).not.toHaveProperty('withholding_rate');
  });

  it('an empty sheet says each row and block still to complete, and that it has no item', async () => {
    const s = await setupSheet();
    await s.choose('TICKET', 'F2');
    await s.rows([{ uid: 1, kind: 'section', description: '', quantity: '', price: '', taxRate: '' }]);
    await s.issue();
    expect(s.issuedBodies()).toEqual([]);
    expect(s.text('sheet-row-1-error')).toBe('Write the title of the section.');
    expect(s.text('sheet-lines-error')).toBe('Add at least one item.');
  });

  it('a blank item beside a written one is not issued: it leaves the sheet and only the written one is sent', async () => {
    const s = await readySheet();
    await s.rows([blankLine(1, '21'), { uid: 2, kind: 'item', description: 'Course', quantity: '1', price: '100', taxRate: '21' }, blankLine(3, '21')]);
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.issue();
    expect(s.issuedBodies().map((body) => body.lines)).toEqual([[{ description: 'Course', quantity: '1', unit_price: 10000, tax_rate: '21' }]]);
    expect(s.wrapper.findComponent(SheetLinesEditor).props('lines').map((line: DraftLine) => line.uid)).toEqual([2]);
  });

  it('with only a blank item nothing is issued, and a half-written item is still said under its row', async () => {
    const s = await readySheet();
    await s.rows([blankLine(1, '21')]);
    await s.issue();
    expect(s.text('sheet-lines-error')).toBe('Add at least one item.');
    expect(s.find('sheet-row-1-error').exists()).toBe(false);
    await s.rows([blankLine(1, '21'), { uid: 2, kind: 'item', description: '', quantity: '1', price: '100', taxRate: '21' }]);
    await s.issue();
    expect(s.text('sheet-row-2-error')).toBe('Write its description, quantity, price and rate.');
    expect(s.issuedBodies()).toEqual([]);
  });

  it('sends the dates and the payment details the person changed, and leaves the rest to the server', async () => {
    const s = await readySheet();
    const dates = s.wrapper.findComponent(InvoiceDateFields);
    dates.vm.$emit('update:dueDate', '2099-01-31');
    s.wrapper.findComponent(PaymentDetailsFields).vm.$emit('update:iban', '');
    await flush();
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.issue();
    const [sent] = s.issuedBodies();
    expect(sent).toMatchObject({ due_date: '2099-01-31', payment_iban: '' });
    expect(sent).not.toHaveProperty('issue_date');
    expect(sent).not.toHaveProperty('payment_method');
  });

  it('reads each price in the business’s money: «12,50 zł» in Poland, «1.234» yen in Japan', async () => {
    for (const [company, typed, cents] of [
      [POLISH, '12,50 zł', 1250],
      [JAPANESE, '1.234', 1234],
    ] as const) {
      const s = await readySheet({ company });
      await s.line('Course', typed);
      s.answerBy({ [ISSUE]: [201, CREATED] });
      await s.issue();
      expect(s.issuedBodies()[0].lines).toEqual([{ description: 'Course', quantity: '1', unit_price: cents, tax_rate: '21' }]);
      s.wrapper.unmount();
    }
  });

  it('a business whose money cannot be read says so with «Retry»; once its money arrives «Issue invoice» lights up', async () => {
    const s = await setupSheet({ company: null });
    await s.choose('TICKET', 'F2');
    await s.line('Course', '1500');
    await expectWindowSaysMoneyUnreadable(s, 'invoice-sheet-issue', s.sent);
  });

  it('says when the territory cannot be read; the rate typed is issued', async () => {
    const s = await setupSheet();
    s.call.push(errorFrame(s.subId(DEFAULTS), 'invoice.boom'));
    await flush();
    expect(s.text('invoice-sheet-territory')).toBe('Could not read the business’s tax territory: type the rate of each line.');
    await s.choose('TICKET', 'F2');
    await s.line('Coffee', '1,50', { taxRate: '7' });
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.issue();
    expect(s.issuedBodies()[0].lines).toEqual([{ description: 'Coffee', quantity: '1', unit_price: 150, tax_rate: '7' }]);
  });
});

describe('InvoiceSheetPage: what the server refuses', () => {
  it('stays on the sheet with what was written; a refused field says it under itself until it is corrected', async () => {
    const s = await readySheet();
    const refused = { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { customer_tax_id: 'That tax ID is not valid.' } } };
    s.answerBy({ [ISSUE]: [422, refused] });
    await s.issue();
    expect(s.text('invoice-sheet-failure')).toContain('Check the highlighted details.');
    expect(s.fieldErrors()).toEqual({ customer_tax_id: 'That tax ID is not valid.' });
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/new');

    await s.recipient({ ...RECIPIENT, taxId: 'B76365789' });
    expect(s.fieldErrors()).toEqual({});
    expect(s.find('invoice-sheet-failure').exists()).toBe(false);

    await s.issue();
    expect(s.fieldErrors()).toEqual({ customer_tax_id: 'That tax ID is not valid.' });
  });

  it('a refused series, «Attention of» or footnote says it under itself', async () => {
    const s = await readySheet();
    s.wrapper.findAllComponents(BlockInserter).at(-1)?.vm.$emit('insert', 'footnote');
    await flush();
    await s.find('sheet-contact').setValue('Ana Pérez');
    const fields = { series_code: 'The series is not active.', customer_contact: 'Too long.', notes: 'Far too long.' };
    s.answerBy({ [ISSUE]: [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields } }] });
    await s.issue();
    expect(s.wrapper.findComponent(SeriesSelectStub).props('errorText')).toBe('The series is not active.');
    expect([s.text('sheet-contact-error'), s.text('sheet-footnote-error')]).toEqual(['Too long.', 'Far too long.']);
  });

  it('a refused row says it under that row', async () => {
    const s = await readySheet();
    s.answerBy({ [ISSUE]: [422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { 'lines.0.tax_rate': 'Enter a number.' } } }] });
    await s.issue();
    expect(s.text('sheet-row-1-error')).toBe('Enter a number.');
    expect(s.wrapper.findComponent(SheetLinesEditor).props('lines')[0].description).toBe('Course');
  });

  it('a server that cannot take it keeps the sheet, with Retry', async () => {
    const s = await readySheet();
    s.answerBy({ [ISSUE]: [503, { error: { code: 'internal_error', message: '' } }] });
    await s.issue();
    expect(s.text('invoice-sheet-failure')).toContain('We couldn’t confirm whether the invoice was issued');
    expect(s.text('invoice-sheet-failure')).toContain('Retry won’t issue it twice.');
    expect(s.text('invoice-sheet-failure')).toContain('Your changes are still on the sheet.');
    s.answerBy({ [ISSUE]: [201, CREATED] });
    await s.find('invoice-sheet-retry').trigger('click');
    await flush();
    expect(s.issuedBodies()).toHaveLength(2);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
  });
});

describe('InvoiceSheetPage: leaving with changes', () => {
  it('leaves at once as it opened: the series it picks and the territory’s rate are no change', async () => {
    const s = await setupSheet();
    await s.choose('FACT', 'F1');
    expect(s.holds()).toBe(false);
  });

  it('asks before what was written is lost', async () => {
    const s = await setupSheet();
    await s.choose('FACT', 'F1');
    await s.find('sheet-contact').setValue('Ana Pérez');
    expect(s.holds()).toBe(true);
  });

  it('a series chosen by the person asks too', async () => {
    const s = await setupSheet();
    await s.choose('FACT', 'F1');
    await s.choose('TICKET', 'F2');
    expect(s.holds()).toBe(true);
  });
});

describe('InvoiceSheetPage: in Spanish', () => {
  it('says «Factura» and «Emitir factura»', async () => {
    const s = await setupSheet({ locale: 'es' });
    expect(s.text('sheet-heading')).toBe('Factura');
    expect(s.text('invoice-sheet-issue')).toBe('Emitir factura');
  });
});

const INVOICED: QuoteOut = { ...ACCEPTED, status: 'invoiced', invoices: [{ id: 'i9', number: 'FACT-2026-000009', can_open: true }] };

describe('InvoiceSheetPage: the invoice of an accepted quote', () => {
  it('loads with the shape of the sheet, and «Issue invoice» waits', async () => {
    const s = await setupQuoteSheet({ quote: false });
    expect(s.find('invoice-sheet-loading').exists()).toBe(true);
    expect(s.find('invoice-sheet-paper').exists()).toBe(false);
    expect((s.find('invoice-sheet-issue').element as HTMLButtonElement & { disabled: boolean }).disabled).toBe(true);
  });

  it('is titled by the quote, goes back to it and opens with what it says, its customer with their card’s tax details', async () => {
    const s = await setupQuoteSheet();
    expect(s.find('invoice-sheet-loading').exists()).toBe(false);
    expect(s.page().props()).toMatchObject({ title: 'Convert PRE-2026-000001 into an invoice', backHref: '/invoice/quotes/q1' });
    expect(s.text('sheet-heading')).toBe('Invoice');
    expect(s.wrapper.findComponent(RecipientFields).props('modelValue')).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: 'B76543214' });
    expect(s.text('invoice-sheet-issue')).toBe('Issue invoice');
    expect(s.find('invoice-sheet-tax-changed').exists()).toBe(false);
  });

  it('says the VAT changed since the quote and adds up with today’s rate, the one its invoice takes', async () => {
    const today = { ...ACCEPTED.lines[0], tax_category_key: 'product.generic', product_id: 'p1', invoice_tax_rate: '22.00' };
    const s = await setupQuoteSheet({ doc: { ...ACCEPTED, lines: [today] } });
    expect(s.text('invoice-sheet-tax-changed')).toBe(
      'The VAT changed since the quote: the total is today’s, the one the invoice will have, not the one the customer accepted.',
    );
    expect(s.text('sheet-totals-total')).toMatch(/€976\.00$/);
  });

  it('everything on it is written before it is issued: its rows, its footnote, «Attention of» and its blocks', async () => {
    const s = await setupQuoteSheet();
    const rows = s.wrapper.findComponent(SheetLinesEditor);
    expect([rows.props('readonly'), rows.props('lines').map((line: { description: string }) => line.description)]).toEqual([false, ['Hours of work']]);
    expect((s.find('sheet-footnote').element as HTMLTextAreaElement).value).toBe('Materials not included');
    expect((s.find('sheet-contact').element as HTMLInputElement).value).toBe('Luis Lema');
    expect(s.find('sheet-block-2-title').exists()).toBe(true);
  });

  it('issues what the sheet says: a row retold and lowered, and no footnote nor «Attention of»', async () => {
    const s = await setupQuoteSheet();
    const [hours] = s.wrapper.findComponent(SheetLinesEditor).props('lines') as DraftLine[];
    s.wrapper.findComponent(SheetLinesEditor).vm.$emit('update:lines', [{ ...hours, description: 'Hours, first week', quantity: '8' }]);
    s.wrapper.findComponent(SheetParties).vm.$emit('update:contact', '');
    s.wrapper.findComponent(SheetBody).vm.$emit('update:notes', '');
    await flush();
    const body = (await s.issue([200, INVOICED])) as Record<string, unknown>;
    expect([body.lines, body.notes, body.customer_contact]).toEqual([
      [{ description: 'Hours, first week', quantity: '8', unit_price: 4000, tax_rate: '21', quote_position: 1 }],
      '',
      '',
    ]);
  });

  it('issues more than is left of the quote: an item raised above it and a row of its own, which invoices none of its items', async () => {
    const s = await setupQuoteSheet();
    const [hours] = s.wrapper.findComponent(SheetLinesEditor).props('lines') as DraftLine[];
    const visit = { ...blankLine(hours.uid + 1, '21'), description: 'Extra visit', price: '45' };
    s.wrapper.findComponent(SheetLinesEditor).vm.$emit('update:lines', [{ ...hours, quantity: '25' }, visit]);
    await flush();
    const body = (await s.issue([200, INVOICED])) as Record<string, unknown>;
    expect([s.find('invoice-sheet-failure').exists(), body.lines]).toEqual([
      false,
      [
        { description: 'Hours of work', quantity: '25', unit_price: 4000, tax_rate: '21', quote_position: 1 },
        { description: 'Extra visit', quantity: '1', unit_price: 4500, tax_rate: '21' },
      ],
    ]);
  });

  it('issues it by converting the quote with what the sheet says, says so and opens the invoice', async () => {
    const s = await setupQuoteSheet();
    expect(await s.issue([200, INVOICED])).toEqual({
      quote_id: 'q1',
      series_code: 'FACT',
      customer_id: 'c1',
      customer_name: 'Reformas Lema SL',
      customer_tax_id: 'B76543214',
      customer_address: 'Calle Mar 2, 15001 A Coruña, Spain',
      customer_country: '',
      customer_id_type: '',
      customer_contact: 'Luis Lema',
      notes: 'Materials not included',
      blocks: [{ kind: 'lines' }, { kind: 'text', title: 'Scope', body: 'Two days' }],
      lines: [{ description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21', quote_position: 1 }],
      attempt_key: expect.stringMatching(/^invoice-[\w-]{36}$/),
    });
    expect(s.sent().some((sent) => sent.path === '/api/invoice/invoices')).toBe(false);
    expect(toastSuccess).toHaveBeenCalledWith('Invoice FACT-2026-000009 issued');
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/invoices/i9');
  });

  it('a refusal stays on the sheet with what was written', async () => {
    const s = await setupQuoteSheet();
    const refusal = 'Only an accepted or partially invoiced quote is turned into an invoice. Nothing was issued.';
    await s.issue([409, { error: { code: 'invoice.quote_not_accepted', message: refusal } }]);
    expect(s.text('invoice-sheet-failure')).toContain(refusal);
    expect(s.router.currentRoute.value.fullPath).toBe('/invoice/quotes/q1/invoice');
    expect(s.wrapper.findComponent(RecipientFields).props('modelValue')).toMatchObject({ taxId: 'B76543214' });
  });

  it('says so when the quote is not there, without a sheet', async () => {
    const s = await setupQuoteSheet({ quote: false });
    s.call.push(errorFrame(subId(s.client, 'invoice.quote.get'), 'invoice.quote_not_found'));
    await flush();
    expect(s.text('invoice-sheet-load-error')).toBe('Quote not found');
    expect([s.find('invoice-sheet-loading').exists(), s.find('invoice-sheet-paper').exists()]).toEqual([false, false]);
  });

  it('leaves at once as it opened, and asks once something changed', async () => {
    const s = await setupQuoteSheet();
    expect(unsavedOn(s.page().element)).toBe(false);
    s.wrapper.findComponent(InvoiceDateFields).vm.$emit('update:dueDate', '2026-12-24');
    await flush();
    expect(unsavedOn(s.page().element)).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setupQuoteSheet({ locale: 'es' });
    expect(s.page().props('title')).toBe('Convertir PRE-2026-000001 en factura');
    expect(s.text('invoice-sheet-issue')).toBe('Emitir factura');
  });
});
