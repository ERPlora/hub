// The quote window (INVOICE-F28, F29): «New quote» with the customer (a card of Customers fills the name, or the name
// typed), the date (today unless chosen), the validity (empty is 30 days after its date), the notes and the lines of
// the manual invoice; «Edit quote <number>» opens with what the quote says. The name always travels, the card's id
// when one was chosen; a refusal stays in the window under its field.
import { DateField } from '@erplora/ui/components';
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { business, click, ionValue, mountInvoice } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import type { QuoteOut } from '../operations/quotes';
import InvoiceLinesEditor from './InvoiceLinesEditor.vue';
import QuoteFormModal from './QuoteFormModal.vue';

const CustomerSearchStub = defineComponent({
  name: 'CustomerSearch',
  props: { modelValue: { type: Object, default: null } },
  emits: ['update:modelValue', 'update:open'],
  setup: () => () => h('div', { 'data-testid': 'customer-search-stub' }),
});

const CARD = { customer_id: 'c1', customer_name: 'Reformas Lema SL', display_name: 'Lema' };
async function setup(quote: QuoteOut | null = null) {
  const m = await mountInvoice(QuoteFormModal, { props: { open: true, quote }, stubs: { CustomerSearch: CustomerSearchStub } });
  await m.live();
  await m.result('base.business.get', business());
  const field = (id: string) => m.inDoc(`quote-form-${id}`) as HTMLElement & { value?: string; label?: string; errorText?: string; helperText?: string };
  const submit = () => m.inDoc('quote-form-submit') as HTMLElement & { disabled: boolean };
  const editor = () => m.wrapper.findComponent(InvoiceLinesEditor);
  async function line(description: string, price: string) {
    editor().vm.$emit('update:modelValue', [{ uid: 1, kind: 'item', description, quantity: '20', price, taxRate: '21' }]);
    await m.wrapper.vm.$nextTick();
  }
  async function pick(card: typeof CARD | null) {
    m.wrapper.findComponent(CustomerSearchStub).vm.$emit('update:modelValue', card);
    await m.wrapper.vm.$nextTick();
  }
  async function save(answer: unknown = QUOTE, status = 201) {
    m.answer(status, answer);
    await click(submit());
    return m.sent().at(-1);
  }
  return { ...m, field, submit, editor, line, pick, save };
}

describe('QuoteFormModal: a new quote', () => {
  it('is «New quote», with the customer, today’s date, an empty validity, the notes and one blank line', async () => {
    const s = await setup();
    expect(s.inDoc('quote-form')?.getAttribute('aria-label')).toBe('New quote');
    expect(s.submit().textContent?.trim()).toBe('Make quote');
    expect([s.field('customer').label, s.field('date').label, s.field('valid-until').label]).toEqual(['Customer', 'Date', 'Valid until']);
    expect(s.field('valid-until').helperText).toBe('Left empty, it is valid for 30 days from its date.');
    expect(s.wrapper.findComponent(CustomerSearchStub).exists()).toBe(true);
    expect(s.editor().props('modelValue')).toHaveLength(1);
    expect(s.submit().disabled).toBe(true);
  });

  it('waits for the customer’s name and a whole line before it can be made', async () => {
    const s = await setup();
    await s.line('Hours of work', '40');
    expect(s.submit().disabled).toBe(true);
    await ionValue(s.field('customer'), 'Bodas Mar', 'ionInput');
    expect(s.submit().disabled).toBe(false);
  });

  it('makes it with the typed name and its lines, says its number and closes', async () => {
    const s = await setup();
    await ionValue(s.field('customer'), ' Bodas Mar ', 'ionInput');
    await ionValue(s.field('notes'), 'Catering for 80', 'ionInput');
    await s.line('Hours of work', '40');
    const sent = await s.save();
    expect(sent).toEqual({
      method: 'POST',
      path: '/api/invoice/quotes',
      query: {},
      body: { customer_name: 'Bodas Mar', notes: 'Catering for 80', lines: [{ description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' }] },
    });
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 created');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    expect(s.wrapper.emitted('saved')?.at(-1)).toEqual([QUOTE]);
  });

  it('a chosen card fills the name, and the name always travels with the card’s id', async () => {
    const s = await setup();
    await s.pick(CARD);
    expect(s.field('customer').value).toBe('Reformas Lema SL');
    await ionValue(s.field('customer'), 'Reformas Lema', 'ionInput');
    await s.line('Hours of work', '40');
    const sent = await s.save();
    expect(sent?.body).toMatchObject({ customer_id: 'c1', customer_name: 'Reformas Lema' });
  });

  it('a card taken away keeps the name and no longer sends its id', async () => {
    const s = await setup();
    await s.pick(CARD);
    await s.pick(null);
    await s.line('Hours of work', '40');
    const sent = await s.save();
    expect(sent?.body).not.toHaveProperty('customer_id');
    expect(sent?.body).toMatchObject({ customer_name: 'Reformas Lema SL' });
  });

  it('a price that is not an amount names its line and sends nothing', async () => {
    const s = await setup();
    await ionValue(s.field('customer'), 'Bodas Mar', 'ionInput');
    await s.line('Hours of work', '40 euros');
    await click(s.submit());
    expect(s.sent()).toEqual([]);
    expect(s.inDoc('quote-form-error')?.textContent).toContain('Line 1: the price is not an amount.');
  });

  it('a refusal stays in the window, under its field, with what was written', async () => {
    const s = await setup();
    await ionValue(s.field('customer'), 'Bodas Mar', 'ionInput');
    await s.line('Hours of work', '40');
    const refusal = 'The validity cannot be before the quote’s date.';
    await s.save({ error: { code: 'invoice.quote_valid_until_before_date', message: refusal, fields: { valid_until: refusal } } }, 409);
    expect(s.field('valid-until').errorText).toBe(refusal);
    expect(s.wrapper.emitted('saved')).toBeUndefined();
    expect(s.field('customer').value).toBe('Bodas Mar');
  });
});

describe('QuoteFormModal: changing a quote', () => {
  it('opens as «Edit quote <number>» with what the quote says', async () => {
    const s = await setup(QUOTE);
    expect(s.inDoc('quote-form')?.getAttribute('aria-label')).toBe('Edit quote PRE-2026-000001');
    expect(s.submit().textContent?.trim()).toBe('Save');
    expect([s.field('customer').value, s.field('notes').value]).toEqual(['Reformas Lema SL', 'Materials not included']);
    expect(s.wrapper.findAllComponents(DateField).map((day) => day.props('modelValue'))).toEqual(['2026-11-20', '2026-12-20']);
    expect(s.editor().props('modelValue')).toEqual([{ uid: 1, kind: 'item', description: 'Hours of work', quantity: '20', price: '40', taxRate: '21' }]);
    expect(s.submit().disabled).toBe(false);
  });

  it('opens with the customer card the quote is linked to in the search', async () => {
    const s = await setup(QUOTE);
    expect(s.wrapper.findComponent(CustomerSearchStub).props('modelValue')).toMatchObject({ customer_id: 'c1', customer_name: 'Reformas Lema SL' });
  });

  it('the card taken away unlinks the quote and keeps the name; a quote without a card says so too', async () => {
    const s = await setup(QUOTE);
    await s.pick(null);
    const sent = await s.save(QUOTE, 200);
    expect(sent?.body).toMatchObject({ quote_id: 'q1', customer_id: '', customer_name: 'Reformas Lema SL' });
    const unlinked = await setup({ ...QUOTE, customer_id: null });
    expect(unlinked.wrapper.findComponent(CustomerSearchStub).props('modelValue')).toBeNull();
    expect((await unlinked.save(QUOTE, 200))?.body).toMatchObject({ customer_id: '' });
  });

  it('saves the quote by its id with all it says, and says so', async () => {
    const s = await setup(QUOTE);
    const sent = await s.save({ ...QUOTE, notes: '' }, 200);
    expect(sent).toEqual({
      method: 'POST',
      path: '/api/invoice/quotes/update',
      query: {},
      body: {
        quote_id: 'q1',
        customer_id: 'c1',
        customer_name: 'Reformas Lema SL',
        date: '2026-11-20',
        valid_until: '2026-12-20',
        notes: 'Materials not included',
        lines: [{ description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' }],
      },
    });
    expect(toastSuccess).toHaveBeenCalledWith('Quote PRE-2026-000001 saved');
  });

  it('sends its sections and notes back in their place, each its kind and description, never as items', async () => {
    const empty = { quantity: '0', unit_price: '0', tax_rate: '0', base_amount: 0, tax_amount: 0, total_amount: 0 };
    const [item] = QUOTE.lines;
    const quote: QuoteOut = {
      ...QUOTE,
      lines: [
        { ...item, ...empty, kind: 'section', description: 'Labour', subtotal: 80000 },
        { ...item, position: 2 },
        { ...item, ...empty, position: 3, kind: 'note', description: 'Weekdays only' },
      ],
    };
    const s = await setup(quote);
    expect(s.submit().disabled).toBe(false);
    expect((await s.save(quote, 200))?.body).toMatchObject({
      lines: [
        { kind: 'section', description: 'Labour' },
        { description: 'Hours of work', quantity: '20', unit_price: 4000, tax_rate: '21' },
        { kind: 'note', description: 'Weekdays only' },
      ],
    });
  });
});

describe('QuoteFormModal: unsaved changes ask before closing (BASE-F05)', () => {
  async function asksBeforeClosing(s: Awaited<ReturnType<typeof setup>>, change: () => Promise<void>, restore: () => Promise<void>) {
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({ overlay: () => s.inDoc('quote-form'), change, restore });
  }

  it('a new quote as opened closes, also once the default rate arrives; a customer or a line written ask', async () => {
    const s = await setup();
    await s.result('invoice.invoice.line_defaults', { tax_rate: '21.00' });
    await asksBeforeClosing(s, () => ionValue(s.field('customer'), 'Bodas Mar', 'ionInput'), () => ionValue(s.field('customer'), '', 'ionInput'));
    await asksBeforeClosing(s, () => s.line('Hours of work', '40'), async () => {
      s.editor().vm.$emit('update:modelValue', [{ uid: 1, kind: 'item', description: '', quantity: '1', price: '', taxRate: '21' }]);
      await s.wrapper.vm.$nextTick();
    });
  });

  it('a quote being changed as opened closes; its notes changed ask', async () => {
    const s = await setup(QUOTE);
    await asksBeforeClosing(s, () => ionValue(s.field('notes'), 'Paid by transfer', 'ionInput'), () => ionValue(s.field('notes'), 'Materials not included', 'ionInput'));
  });
});

