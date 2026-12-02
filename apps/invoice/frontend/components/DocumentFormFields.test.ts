// The body shared by «New manual invoice» (INVOICE-F03) and the quote form (INVOICE-F28, F29): the business's money
// notice, what the form puts first, its two days side by side, what it puts next, «Notes», the lines and what the
// form puts last, in that order; the notes and the lines are the form's (`v-model`), and a refusal of the notes is
// said under them.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { ionValue, mountInvoice } from '../__tests__/mount-invoice';
import DocumentFormFields from './DocumentFormFields.vue';
import InvoiceLinesEditor from './InvoiceLinesEditor.vue';
import { blankLine } from './lines';

const slot = (testid: string) => () => h('div', { 'data-testid': testid });

async function setup(props: Record<string, unknown> = {}) {
  let notes = 'First';
  let lines = [blankLine(1, '21')];
  const Host = defineComponent({
    setup: () => () =>
      h(
        DocumentFormFields,
        {
          testid: 'quote-form',
          notes,
          lines,
          tax: 'igic',
          defaultRate: '7',
          fieldErrors: { notes: 'Too long.' },
          'onUpdate:notes': (value: string | undefined) => (notes = value ?? ''),
          'onUpdate:lines': (value: typeof lines | undefined) => (lines = value ?? []),
          ...props,
        },
        { head: slot('head'), dates: slot('dates'), default: slot('middle'), after: slot('after') },
      ),
  });
  const m = await mountInvoice(Host);
  return { ...m, notes: () => notes, lines: () => lines };
}

describe('DocumentFormFields', () => {
  it('lays out the money notice, the head, the days, the middle, the notes, the lines and the end, in that order', async () => {
    const s = await setup();
    const order = s.wrapper.findAll('[data-testid]').map((el) => el.attributes('data-testid'));
    const wanted = ['head', 'document-form-dates', 'dates', 'middle', 'quote-form-notes', 'invoice-lines-editor', 'after'];
    expect(order.filter((id) => wanted.includes(id ?? ''))).toEqual(wanted);
    expect(s.wrapper.findComponent({ name: 'BusinessMoneyError' }).exists()).toBe(true);
  });

  it('a form whose notes and lines are another document’s (converting a quote) lays out the rest without them', async () => {
    const s = await setup({ notes: undefined, lines: undefined, 'onUpdate:notes': undefined, 'onUpdate:lines': undefined });
    expect(['head', 'dates', 'middle', 'after'].map((id) => s.find(id).exists())).toEqual([true, true, true, true]);
    expect(s.find('quote-form-notes').exists()).toBe(false);
    expect(s.wrapper.findComponent(InvoiceLinesEditor).exists()).toBe(false);
  });

  it('gives the lines to the editor with the territory’s tax and rate, and takes them back', async () => {
    const s = await setup();
    const editor = s.wrapper.findComponent(InvoiceLinesEditor);
    expect([editor.props('tax'), editor.props('defaultRate'), editor.props('modelValue')]).toEqual(['igic', '7', [blankLine(1, '21')]]);
    editor.vm.$emit('update:modelValue', [blankLine(1, '7'), blankLine(2, '7')]);
    expect(s.lines()).toHaveLength(2);
  });

  it('keeps the notes the person types and says their refusal under them', async () => {
    const s = await setup();
    const notes = s.find('quote-form-notes').element as HTMLElement & { value?: string; errorText?: string };
    expect([notes.value, notes.errorText]).toEqual(['First', 'Too long.']);
    expect(notes.classList.contains('ion-invalid')).toBe(true);
    await ionValue(notes, 'Materials not included', 'ionInput');
    expect(s.notes()).toBe('Materials not included');
  });
});
