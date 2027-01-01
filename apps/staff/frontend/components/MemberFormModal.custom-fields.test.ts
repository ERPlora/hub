// The business's own fields on a person's record (STAFF-F01, F02): the shared block at the end of the dialog, sent with
// the record; editing, with what the record says, and what was typed while it loaded stays.
import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { type Control, DETAIL, ROW, setup } from '../__tests__/member-form';
import { BUSINESS, business, mountStaff, settle } from '../__tests__/mount-staff';
import { ROUTES } from '../__tests__/member-form';
import MemberFormModal from './MemberFormModal.vue';

const field = (id: string, value = ''): CustomFieldValueOut => ({
  field_id: id, name: id, field_type: 'text', options: [], is_required: false, sort_order: 0, value,
});
const EMPTY = [field('locker'), field('shirt')];
const RECORD: Record<string, [number, unknown]> = { '/api/staff/members/detail': [200, { ...DETAIL, custom_fields: [field('locker', '12'), field('shirt', 'M')] }] };

function type(control: Control, value: string): void {
  control.value = value;
  control.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

describe('MemberFormModal: the custom fields of the business', () => {
  it('shows none, nor sends any, where there are none', async () => {
    const s = await setup(ROW);
    expect(s.inDoc('staff-member-custom-fields')).toBeNull();
    type(s.field('first_name'), 'Eva');
    s.save().click();
    await settle();
    expect(s.posts().at(-1)?.body).toEqual({ id: 'm1', first_name: 'Eva' });
  });

  it('a new record is created with what was typed in them', async () => {
    const s = await setup();
    await s.wrapper.setProps({ customFields: EMPTY });
    type(s.field('first_name'), 'Ana');
    type(s.field('last_name'), 'López');
    type(s.inDoc('staff-member-field-locker') as Control, '7');
    await settle();
    s.save().click();
    await settle();
    expect(s.posts().at(-1)?.body).toMatchObject({ first_name: 'Ana', field_values: [{ field_id: 'locker', value: '7' }] });
  });

  it('an edit opens with the values of the record and sends only the one changed', async () => {
    const s = await setup(ROW, { routes: RECORD });
    expect((s.inDoc('staff-member-field-shirt') as Control).value).toBe('M');
    type(s.inDoc('staff-member-field-shirt') as Control, 'L');
    await settle();
    s.save().click();
    await settle();
    expect(s.posts().at(-1)?.body).toEqual({ id: 'm1', field_values: [{ field_id: 'shirt', value: 'L' }] });
  });

  it('typed before the record arrives, it stays and the record fills the rest', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const m = await mountStaff(MemberFormModal, { props: { open: false, member: ROW, customFields: EMPTY } });
    const answers = { ...ROUTES, ...RECORD };
    m.net.onApi(async ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      if (path === '/api/staff/members/detail') await held;
      return Response.json(answers[path]?.[1] ?? {}, { status: answers[path]?.[0] ?? 404 });
    });
    await m.live();
    await m.result(BUSINESS, business());
    await m.wrapper.setProps({ open: true });
    await settle();
    const control = (id: string) => m.inDoc(`staff-member-field-${id}`) as Control;
    type(control('locker'), '99');
    release();
    await settle();
    await settle();
    expect([control('locker').value, control('shirt').value]).toEqual(['99', 'M']);
  });

  it('a refusal is said under its field, and leaving with something typed asks first', async () => {
    const message = 'This field is required.';
    const refused: [number, unknown] = [422, { error: { code: 'base.record_field_required', message, fields: { 'field_values.locker': message } } }];
    const s = await setup(ROW, { routes: { ...RECORD, '/api/staff/members/update': refused } });
    type(s.inDoc('staff-member-field-locker') as Control, '');
    await settle();
    s.save().click();
    await settle();
    expect((s.inDoc('staff-member-field-locker') as Control).errorText).toBe(message);
    (s.inDoc('staff-member-form-cancel') as Control).click();
    await settle();
    expect(s.inDoc('staff-member-form')).not.toBeNull();
    expect(s.wrapper.props('open')).toBe(true);
  });
});
