// The «Date» and «Due date» of a manual invoice, the same in «New manual invoice» (INVOICE-F03) and in «Convert into
// invoice» (INVOICE-F35): today unless another day before it is chosen, and a due date never before the date.
import { DateField } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import InvoiceDateFields from './InvoiceDateFields.vue';

async function setup(fieldErrors: Record<string, string> = {}) {
  const issueDate = shallowRef('');
  const dueDate = shallowRef('');
  const Host = defineComponent({
    setup: () => () =>
      h(InvoiceDateFields, {
        testid: 'quote-convert',
        today: '2026-11-24',
        fieldErrors,
        issueDate: issueDate.value,
        dueDate: dueDate.value,
        'onUpdate:issueDate': (value: string) => (issueDate.value = value),
        'onUpdate:dueDate': (value: string) => (dueDate.value = value),
      }),
  });
  const m = await mountInvoice(Host);
  const fields = () => m.wrapper.findAllComponents(DateField);
  return { ...m, issueDate, dueDate, fields };
}

describe('InvoiceDateFields', () => {
  it('shows today, offers no later day and no due date before it', async () => {
    const s = await setup();
    expect(s.fields().map((field) => [field.props('testid'), field.props('modelValue'), field.props('min'), field.props('max'), field.props('required')])).toEqual([
      ['quote-convert-issue-date', '2026-11-24', undefined, '2026-11-24', true],
      ['quote-convert-due-date', '', '2026-11-24', undefined, false],
    ]);
  });

  it('a day chosen is kept, today again is none, and the due date starts from the day chosen', async () => {
    const s = await setup();
    s.fields()[0].vm.$emit('update:modelValue', '2026-11-20');
    await s.wrapper.vm.$nextTick();
    expect(s.issueDate.value).toBe('2026-11-20');
    expect(s.fields()[1].props('min')).toBe('2026-11-20');
    s.fields()[0].vm.$emit('update:modelValue', '2026-11-24');
    s.fields()[1].vm.$emit('update:modelValue', '2026-12-24');
    await s.wrapper.vm.$nextTick();
    expect([s.issueDate.value, s.dueDate.value]).toEqual(['', '2026-12-24']);
  });

  it('says a refusal under its date', async () => {
    const s = await setup({ issue_date: 'Before the last invoice.', due_date: 'Before its date.' });
    expect(s.fields().map((field) => field.props('errorText'))).toEqual(['Before the last invoice.', 'Before its date.']);
  });
});
