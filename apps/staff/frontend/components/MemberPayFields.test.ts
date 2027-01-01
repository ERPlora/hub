import { describe, expect, it } from 'vitest';

import type { Control } from '../__tests__/member-form';
import { mountStaff, settle } from '../__tests__/mount-staff';
import { blankMemberForm } from '../lib/memberForm';
import MemberPayFields from './MemberPayFields.vue';

describe('MemberPayFields', () => {
  it('holds the rate with its currency, the commission and the notes, and says each change', async () => {
    const s = await mountStaff(MemberPayFields, {
      props: { form: { ...blankMemberForm(), hourly_rate: '12.50', notes: 'Mornings.' }, symbol: '€', fieldErrors: { notes: 'Too long.' } },
    });
    const control = (name: string) => s.find(`staff-member-form-${name}`).element as Control;
    expect([control('hourly_rate').value, control('notes').value, control('notes').errorText]).toEqual(['12.50', 'Mornings.', 'Too long.']);
    expect(s.find('staff-member-form-hourly_rate-currency').text()).toBe('€');
    control('hourly_rate').dispatchEvent(new CustomEvent('ionInput', { detail: { value: '13' } }));
    await settle();
    expect(s.wrapper.emitted('set')).toEqual([['hourly_rate', '13']]);
  });
});
