// The record form of a staff member (STAFF-F01, F02, F03, F21): one form for «New» and «Edit · {name}».
// What the person types becomes the operation's input here, so the pages hold no rule:
//   - New sends every field (empty optional texts as ''), none for role/user/hire date when unset,
//     and the pay only when the person may see it (otherwise the server refuses it);
//   - Edit sends ONLY what changed (STAFF-F02 «solo cambia lo enviado»), `null` to clear the role,
//     the Hub user or the hire date, and the pay only when it may see it and it changed;
//   - money is typed in the business's currency and travels in its whole minor units (with its decimals:
//     none in yen); the commission travels as typed.
import { describe, expect, expectTypeOf, it } from 'vitest';

import type { CompensationOut, MemberDetailOut } from '../../../../frontend/generated/operation-types/staff';
import type { Money } from './format';
import { blankMemberForm, createPayload, formFromRecord, formFromRow, patchPayload, type SendOptions } from './memberForm';

const YEN: Money = { currency: 'JPY', decimals: 0 };
const EUR: Money = { currency: 'EUR', decimals: 2 };

const DETAIL: MemberDetailOut = {
  id: 'm1',
  first_name: 'Ana',
  last_name: 'López',
  full_name: 'Ana López',
  email: 'ana@example.com',
  phone: '600 000 000',
  employee_number: 'E-7',
  role_id: 'r1',
  role_name: 'Stylist',
  user_id: '4',
  status: 'active',
  is_bookable: true,
  hire_date: '2024-02-01',
  color: '#AA3300',
  specialties: 'Colour',
  bio: 'Ten years.',
  created_at: '2026-01-01T10:00:00Z',
  updated_at: '2026-01-01T10:00:00Z',
  custom_fields: [],
};

const PAY: CompensationOut = {
  id: 'm1',
  user_id: '4',
  full_name: 'Ana López',
  role_id: 'r1',
  role_name: 'Stylist',
  status: 'active',
  hourly_rate: 1250,
  commission_rate: '12.50',
  notes: 'Prefers mornings.',
};

describe('blankMemberForm', () => {
  it('is a new person: nothing typed, bookable, active, no role nor Hub user', () => {
    expect(blankMemberForm()).toEqual({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      employee_number: '',
      role_id: '',
      user_id: '',
      status: 'active',
      is_bookable: true,
      hire_date: '',
      color: '',
      specialties: '',
      bio: '',
      hourly_rate: '',
      commission_rate: '',
      notes: '',
    });
  });
});

describe('createPayload (New)', () => {
  it('sends the typed record, trimmed, with role and Hub user when chosen', () => {
    const form = { ...blankMemberForm(), first_name: ' Ana ', last_name: 'López', email: 'ana@example.com ', role_id: 'r1', user_id: '4', hire_date: '2024-02-01', color: '#aa3300' };
    expect(createPayload(form, { pay: false, money: EUR })).toEqual({
      first_name: 'Ana',
      last_name: 'López',
      email: 'ana@example.com',
      phone: '',
      employee_number: '',
      role_id: 'r1',
      user_id: '4',
      hire_date: '2024-02-01',
      is_bookable: true,
      color: '#aa3300',
      specialties: '',
      bio: '',
    });
  });

  it('leaves out role, Hub user and hire date when not chosen', () => {
    const payload = createPayload({ ...blankMemberForm(), first_name: 'A', last_name: 'B' }, { pay: false, money: EUR });
    expect(payload).not.toHaveProperty('role_id');
    expect(payload).not.toHaveProperty('user_id');
    expect(payload).not.toHaveProperty('hire_date');
  });

  it('sends the pay in cents only to whoever may see it', () => {
    const form = { ...blankMemberForm(), first_name: 'A', last_name: 'B', hourly_rate: '12,50', commission_rate: '7.5', notes: 'x' };
    expect(createPayload(form, { pay: true, money: EUR })).toMatchObject({ hourly_rate: 1250, commission_rate: '7.5', notes: 'x' });
    const without = createPayload(form, { pay: false, money: EUR });
    for (const key of ['hourly_rate', 'commission_rate', 'notes']) expect(without).not.toHaveProperty(key);
  });

  // The rate travels in the minor units of the business's currency, not on the euro's scale.
  it('in yen the typed rate travels as it is: «1500» is 1500, not 150000', () => {
    const form = { ...blankMemberForm(), first_name: 'A', last_name: 'B', hourly_rate: '1500' };
    expect(createPayload(form, { pay: true, money: YEN })).toMatchObject({ hourly_rate: 1500 });
  });

  // hub#921: the rate is read only in the business's money, so whoever sends must have it (vue-tsc holds the dialog to
  // that): never «1500» yen read with two decimals, as 150000, because the business had not answered yet.
  it('the business’s money is required to send: there is no reading without it', () => {
    expectTypeOf<SendOptions['money']>().toEqualTypeOf<Money>();
  });

  it('an empty commission is 0; a rate that is not a figure goes as typed for the server to refuse under it', () => {
    const form = { ...blankMemberForm(), first_name: 'A', last_name: 'B', hourly_rate: 'doce' };
    expect(createPayload(form, { pay: true, money: EUR })).toMatchObject({ hourly_rate: 'doce', commission_rate: '0' });
  });
});

describe('formFromRecord (Edit · {name})', () => {
  it('fills the form with the record and, when given, its pay in the reader’s decimal mark', () => {
    expect(formFromRecord(DETAIL, PAY, 'es')).toEqual({
      first_name: 'Ana',
      last_name: 'López',
      email: 'ana@example.com',
      phone: '600 000 000',
      employee_number: 'E-7',
      role_id: 'r1',
      user_id: '4',
      status: 'active',
      is_bookable: true,
      hire_date: '2024-02-01',
      color: '#AA3300',
      specialties: 'Colour',
      bio: 'Ten years.',
      hourly_rate: '12,50',
      commission_rate: '12,5',
      notes: 'Prefers mornings.',
    });
  });

  it('the rate in the decimals of the business\'s currency: none in yen', () => {
    expect(formFromRecord(DETAIL, { ...PAY, hourly_rate: 1500 }, 'es', YEN).hourly_rate).toBe('1500');
  });

  it('without the pay, its fields stay empty', () => {
    expect(formFromRecord({ ...DETAIL, role_id: null, user_id: null, hire_date: null }, null, 'en')).toMatchObject({
      role_id: '',
      user_id: '',
      hire_date: '',
      hourly_rate: '',
      commission_rate: '',
      notes: '',
    });
  });

  it('a contact detail that comes null (not seen) stays empty, and Save never sends it unless typed', () => {
    const form = formFromRecord({ ...DETAIL, email: null, phone: null }, PAY, 'en');
    expect([form.email, form.phone]).toEqual(['', '']);
    expect(patchPayload('m1', form, form, { pay: true, money: EUR })).toEqual({ id: 'm1' });
  });
});

describe('patchPayload (Edit sends only what changed)', () => {
  const original = formFromRecord(DETAIL, PAY, 'en');

  it('nothing changed: only the id', () => {
    expect(patchPayload('m1', original, original, { pay: true, money: EUR })).toEqual({ id: 'm1' });
  });

  it('a changed text, status or toggle goes alone, trimmed', () => {
    const form = { ...original, phone: ' 611 ', status: 'on_leave' as const, is_bookable: false };
    expect(patchPayload('m1', original, form, { pay: true, money: EUR })).toEqual({ id: 'm1', phone: '611', status: 'on_leave', is_bookable: false });
  });

  it('«No role», «No Hub access» and an emptied hire date clear them with null', () => {
    const form = { ...original, role_id: '', user_id: '', hire_date: '' };
    expect(patchPayload('m1', original, form, { pay: false, money: EUR })).toEqual({ id: 'm1', role_id: null, user_id: null, hire_date: null });
  });

  it('a new Hub user goes as a number', () => {
    expect(patchPayload('m1', original, { ...original, user_id: '9' }, { pay: false, money: EUR })).toEqual({ id: 'm1', user_id: '9' });
  });

  it('the pay goes only when it may be seen and it changed; the same figure written another way is no change', () => {
    const form = { ...original, hourly_rate: '12.5', commission_rate: '15', notes: 'Afternoons now.' };
    expect(patchPayload('m1', original, form, { pay: true, money: EUR })).toEqual({ id: 'm1', commission_rate: '15', notes: 'Afternoons now.' });
    expect(patchPayload('m1', original, form, { pay: false, money: EUR })).toEqual({ id: 'm1' });
    expect(patchPayload('m1', original, { ...original, hourly_rate: '13' }, { pay: true, money: EUR })).toEqual({ id: 'm1', hourly_rate: 1300 });
  });

  it('in yen the rate is compared and sent in yen', () => {
    const yen = formFromRecord(DETAIL, { ...PAY, hourly_rate: 1500 }, 'en', YEN);
    expect(patchPayload('m1', yen, { ...yen, hourly_rate: '1500' }, { pay: true, money: YEN })).toEqual({ id: 'm1' });
    expect(patchPayload('m1', yen, { ...yen, hourly_rate: '1600' }, { pay: true, money: YEN })).toEqual({ id: 'm1', hourly_rate: 1600 });
  });
});

describe('formFromRow: what the directory already says, at once', () => {
  it('fills what a row carries and leaves the rest as a new form', () => {
    const row = { ...DETAIL, email: null, role_id: null, hire_date: null };
    expect(formFromRow(row)).toEqual({
      ...blankMemberForm(), first_name: 'Ana', last_name: 'López', phone: '600 000 000', employee_number: 'E-7', user_id: '4', color: '#AA3300',
    });
  });
});
