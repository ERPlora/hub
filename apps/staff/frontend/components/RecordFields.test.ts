// The read-only list of a record's fields that «My record» and a time-off request open: each label with its value,
// in order, under the testids of the window that shows them.
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import RecordFields from './RecordFields.vue';

const pairs = (wrapper: ReturnType<typeof mount>) =>
  wrapper.findAll('[data-testid="staff-thing-field"]').map((field) => [field.find('dt').text(), field.find('dd').text()]);

describe('RecordFields', () => {
  it('says each field by its label, in the order given', () => {
    const wrapper = mount(RecordFields, { props: { testid: 'staff-thing', fields: [['Reason', 'Day off'], ['Notes', '—']] } });
    expect(wrapper.find('dl[data-testid="staff-thing-fields"]').exists()).toBe(true);
    expect(pairs(wrapper)).toEqual([
      ['Reason', 'Day off'],
      ['Notes', '—'],
    ]);
  });

  it('keeps the lines of a long value', () => {
    const wrapper = mount(RecordFields, { props: { testid: 'staff-thing', fields: [['Notes', 'Back on Tuesday\nCall first']] } });
    expect(wrapper.find('dd').element.textContent).toBe('Back on Tuesday\nCall first');
  });
});
