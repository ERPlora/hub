// «Convert into invoice» (INVOICE-F35): the window of a manual invoice without its notes and lines, which are the accepted
// quote's; the recipient starts with the quote's customer and the tax details of its card. It issues the invoice by the
// quote's id, says so, closes and hands the invoiced quote to the page; a refusal stays in the window.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { CustomerSearchStub, RECIPIENT, SeriesSelectStub, seriesPicker } from '../__tests__/invoice-create';
import { click, flush, mountInvoice, OWNER } from '../__tests__/mount-invoice';
import { QUOTE } from '../__tests__/quote';
import type { QuoteOut } from '../operations/quotes';
import DocumentFormFields from './DocumentFormFields.vue';
import InvoiceDateFields from './InvoiceDateFields.vue';
import QuoteConvertModal from './QuoteConvertModal.vue';
import RecipientFields from './RecipientFields.vue';

const CARD = { id: 'c1', name: 'Luis Lema', company_name: 'Reformas Lema SL', tax_id: 'B76543214', address: 'Calle Mar 2', postal_code: '15001', city: 'A Coruña', country: 'ES' };
const INVOICED: QuoteOut = { ...QUOTE, status: 'invoiced', invoice: { id: 'i9', number: 'FACT-2026-000009' } };
const ACCEPTED: QuoteOut = { ...QUOTE, status: 'accepted' };
const MAKER = withMenu('invoice', { ...OWNER, permissions: [...OWNER.permissions, 'invoice.view_quote', 'invoice.add_quote'] });
const BLIND = withMenu('invoice', { ...MAKER, permissions: MAKER.permissions.filter((code) => !code.startsWith('customer.')) });
const CARD_PATH = '/api/customer/customers/detail';

type CardAnswer = [number, unknown] | (() => Promise<Response>);

async function setup(options: { quote?: QuoteOut; card?: CardAnswer; session?: typeof MAKER; locale?: 'en' | 'es' } = {}) {
  const m = await mountInvoice(QuoteConvertModal, {
    props: { open: true, quote: options.quote ?? ACCEPTED },
    session: options.session ?? MAKER,
    locale: options.locale ?? 'en',
    stubs: { SeriesSelect: SeriesSelectStub, CustomerSearch: CustomerSearchStub },
    answers: { [CARD_PATH]: options.card ?? [200, CARD] },
  });
  await m.live();
  await flush();
  const choose = seriesPicker(m);
  const recipient = () => m.wrapper.findComponent(RecipientFields);
  const submit = () => m.inDoc('quote-convert-submit') as HTMLElement & { disabled: boolean };
  /** «Issue invoice» pressed, the server answering `answer`; the body the window sent. */
  async function issue(answer: [number, unknown] = [200, INVOICED]): Promise<unknown> {
    m.answerBy({ '/api/invoice/quotes/convert': answer });
    await click(submit());
    await flush();
    return m.sent().find((sent) => sent.path === '/api/invoice/quotes/convert')?.body;
  }
  return { ...m, choose, recipient, submit, issue };
}

describe('QuoteConvertModal', () => {
  it('is titled by the quote, says the lines are the quote’s and asks the rest of a manual invoice', async () => {
    const s = await setup();
    expect(s.inDoc('quote-convert')?.getAttribute('aria-label')).toBe('Convert PRE-2026-000001 into an invoice');
    expect(s.find('quote-convert-note').text()).toBe('The invoice carries the quote’s lines, amounts and notes.');
    expect(s.wrapper.findComponent(InvoiceDateFields).props('testid')).toBe('quote-convert');
    expect(s.wrapper.findComponent(DocumentFormFields).props()).toMatchObject({ notes: undefined, lines: undefined });
    expect(s.submit().textContent?.trim()).toBe('Issue invoice');
  });

  it('starts with the quote’s customer and the tax details of its card', async () => {
    const s = await setup();
    expect(s.sent().find((call) => call.path === CARD_PATH)?.query).toEqual({ id: 'c1' });
    expect(s.recipient().props('modelValue')).toEqual({
      customerId: 'c1',
      name: 'Reformas Lema SL',
      taxId: 'B76543214',
      address: 'Calle Mar 2, 15001 A Coruña, Spain',
      country: 'ES',
      idType: '',
    });
  });

  it('issues the invoice by the quote’s id with what the window says, says so, closes and hands over the quote', async () => {
    const s = await setup();
    await s.choose('FACT', 'F1');
    expect(await s.issue()).toEqual({
      quote_id: 'q1',
      series_code: 'FACT',
      customer_id: 'c1',
      customer_name: 'Reformas Lema SL',
      customer_tax_id: 'B76543214',
      customer_address: 'Calle Mar 2, 15001 A Coruña, Spain',
      customer_country: '',
      customer_id_type: '',
    });
    expect(toastSuccess).toHaveBeenCalledWith('Invoice FACT-2026-000009 issued');
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    expect(s.wrapper.emitted('converted')?.at(-1)).toEqual([INVOICED]);
  });

  it('taking the quote’s card away issues it to the customer written, without any card', async () => {
    const s = await setup();
    await s.choose('FACT', 'F1');
    s.recipient().vm.$emit('update:modelValue', { ...RECIPIENT, customerId: null });
    expect(await s.issue()).toMatchObject({ quote_id: 'q1', customer_id: '', customer_name: 'Talleres Pérez SL', customer_tax_id: 'B12345674' });
  });

  it('a card that answers once the window shows another quote is not taken', async () => {
    let answer: (response: Response) => void = () => {};
    const s = await setup({ card: () => new Promise<Response>((resolve) => (answer = resolve)) });
    await s.wrapper.setProps({ open: false });
    const other: QuoteOut = { ...ACCEPTED, id: 'q2', number: 'PRE-2026-000002', customer_id: null, customer_name: 'Ana Pérez' };
    await s.wrapper.setProps({ quote: other, open: true });
    answer(Response.json(CARD));
    await flush();
    expect(s.recipient().props('modelValue')).toMatchObject({ customerId: null, name: 'Ana Pérez', taxId: '', address: '' });
  });

  it('on an invoice series it waits for the customer’s tax ID and address; a ticket does not', async () => {
    const s = await setup({ quote: { ...ACCEPTED, customer_id: null } });
    expect(s.sent().some((call) => call.path === CARD_PATH)).toBe(false);
    expect(s.recipient().props('modelValue')).toMatchObject({ customerId: null, name: 'Reformas Lema SL', taxId: '' });
    await s.choose('FACT', 'F1');
    expect(s.submit().disabled).toBe(true);
    s.recipient().vm.$emit('update:modelValue', RECIPIENT);
    await flush();
    expect(s.submit().disabled).toBe(false);
    s.recipient().vm.$emit('update:modelValue', { ...RECIPIENT, taxId: '', address: '' });
    await s.choose('TICKET', 'F2');
    expect(s.submit().disabled).toBe(false);
  });

  it('a refusal stays in the window with what was written', async () => {
    const s = await setup();
    await s.choose('FACT', 'F1');
    const refusal = 'Only an accepted quote is turned into an invoice. Nothing was issued.';
    await s.issue([409, { error: { code: 'invoice.quote_not_accepted', message: refusal } }]);
    expect(s.inDoc('quote-convert-error')?.textContent).toContain(refusal);
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    expect(s.recipient().props('modelValue')).toMatchObject({ taxId: 'B76543214' });
  });

  it('whoever does not read the cards starts with the quote’s customer by name', async () => {
    const s = await setup({ session: BLIND });
    expect(s.sent().some((call) => call.path === CARD_PATH)).toBe(false);
    expect(s.recipient().props('modelValue')).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: '' });
  });

  it('a card that cannot be read is said, and its details are typed', async () => {
    const s = await setup({ card: [500, { error: { code: 'internal_error', message: 'boom' } }] });
    expect(toastError).toHaveBeenCalledWith('The customer’s card could not be read: type their details.');
    expect(s.recipient().props('modelValue')).toMatchObject({ customerId: 'c1', name: 'Reformas Lema SL', taxId: '' });
  });

  it('asks before closing once something changed', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    const due = (value: string) => async () => {
      s.wrapper.findComponent(InvoiceDateFields).vm.$emit('update:dueDate', value);
      await flush();
    };
    await expectUnsavedFormAsksBeforeClosing({ overlay: () => s.inDoc('quote-convert'), change: due('2026-12-24'), restore: due('') });
  });

  describe('with free blocks', () => {
    const WITH_BLOCKS: QuoteOut = {
      ...ACCEPTED,
      blocks: [
        { kind: 'text', title: 'Object', body: 'Kitchen' },
        { kind: 'lines' },
        { kind: 'text', title: '', body: 'Payment on delivery\nBank transfer' },
        { kind: 'annex', title: 'Plans', body: 'Floor 1' },
      ],
    };
    const box = (s: Awaited<ReturnType<typeof setup>>, index: number) => s.find(`quote-convert-block-${index}`);
    const heading = (s: Awaited<ReturnType<typeof setup>>) => s.find('quote-convert-blocks').find('ion-list-header').element.textContent?.trim();
    async function tick(s: Awaited<ReturnType<typeof setup>>, index: number, checked: boolean): Promise<void> {
      box(s, index).element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked } }));
      await flush();
    }

    it('lists each free block with a box, all of them ticked, named by its title or the start of its text', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      expect(heading(s)).toBe('Blocks that go to the invoice');
      expect([0, 2, 3].map((index) => [box(s, index).text(), (box(s, index).element as HTMLElement & { checked: boolean }).checked])).toEqual([
        ['Object', true],
        ['Payment on delivery', true],
        ['Plans', true],
      ]);
      expect(s.find('quote-convert-blocks').findAll('ion-note').map((note) => note.text())).toEqual(['Annex']);
    });

    it('all of them ticked, it sends no list: every block goes', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      await s.choose('FACT', 'F1');
      expect(await s.issue()).not.toHaveProperty('blocks');
    });

    it('with one unticked, it sends the blocks still ticked, with the mark of the lines in its place', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      await s.choose('FACT', 'F1');
      await tick(s, 2, false);
      expect((box(s, 2).element as HTMLElement & { checked: boolean }).checked).toBe(false);
      const [object, mark, , annex] = WITH_BLOCKS.blocks;
      expect(await s.issue()).toMatchObject({ quote_id: 'q1', blocks: [object, mark, annex] });
    });

    it('ticked again, every block goes again', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      await s.choose('FACT', 'F1');
      await tick(s, 0, false);
      await tick(s, 0, true);
      expect(await s.issue()).not.toHaveProperty('blocks');
    });

    it('reopened, every block starts ticked', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      await tick(s, 3, false);
      await s.wrapper.setProps({ open: false });
      await s.wrapper.setProps({ open: true });
      await flush();
      expect((box(s, 3).element as HTMLElement & { checked: boolean }).checked).toBe(true);
    });

    it('asks before closing once a block was unticked', async () => {
      const s = await setup({ quote: WITH_BLOCKS });
      const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
      await expectUnsavedFormAsksBeforeClosing({ overlay: () => s.inDoc('quote-convert'), change: () => tick(s, 2, false), restore: () => tick(s, 2, true) });
    });

    it('a quote without free blocks shows no list', async () => {
      expect((await setup()).find('quote-convert-blocks').exists()).toBe(false);
      expect((await setup({ quote: { ...ACCEPTED, blocks: [{ kind: 'lines' }] } })).find('quote-convert-blocks').exists()).toBe(false);
    });

    it('speaks Spanish', async () => {
      const s = await setup({ quote: WITH_BLOCKS, locale: 'es' });
      expect(heading(s)).toBe('Bloques que pasan a la factura');
      expect(s.find('quote-convert-blocks').find('ion-note').text()).toBe('Anexo');
    });
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.inDoc('quote-convert')?.getAttribute('aria-label')).toBe('Convertir PRE-2026-000001 en factura');
    expect(s.find('quote-convert-note').text()).toBe('La factura lleva las líneas, los importes y las notas del presupuesto.');
    expect(s.submit().textContent?.trim()).toBe('Emitir factura');
  });
});
