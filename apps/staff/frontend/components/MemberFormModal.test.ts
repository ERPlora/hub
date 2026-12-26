// STAFF-F01, F02, F03, F21 — the record of a staff member, the old side panel as a dialog: «New» from
// «+», «Edit · {name}» from a row. Fields, in the old order: First name, Last name, Email, Phone,
// Employee ID, Role («No role»), Hub user («No Hub access», with the hint of why to link one), Status
// (only when editing), Bookable, Hire date, Color, Specialties, Bio and,
// for whoever may see the pay, Hourly rate, Commission (%) and the HR notes. Role and Hub user are
// Combo fields that search the server (a business may have more than the 100 it gives at once): the
// active roles (`staff.role.list`) and the accounts with access to this business
// (`staff.account.list`), «No role» / «No Hub access» first. Editing reads the full record and its pay when
// it opens, and saves only what changed. The server judges: a 422 goes under its field, a 409 (the
// Hub user already linked to someone else) on top, and the dialog stays open with what was typed.
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { type Control, setup } from '../__tests__/member-form';
import { click, EMPLOYEE, ionChecked, ionValue, MANAGER, settle } from '../__tests__/mount-staff';

describe('MemberFormModal: New (STAFF-F01)', () => {
  it('is «New», with the old fields in order and no Status (a new person is born Active)', async () => {
    const s = await setup();
    expect(s.inDoc('staff-member-form')?.getAttribute('aria-label')).toBe('New');
    // A Combo and a DateField carry `data-field` on their wrapper, around their ion-input.
    const label = (el: Element) => (el as Control).label ?? (el.querySelector('ion-input') as Control | null)?.label ?? el.textContent?.trim();
    const labels = [...(s.inDoc('staff-member-form-fields') as HTMLElement).querySelectorAll('[data-field]')].map(label);
    expect(labels).toEqual([
      'First name',
      'Last name',
      'Email',
      'Phone',
      'Employee ID',
      'Role',
      'Hub user',
      'Bookable',
      'Hire date',
      'Color',
      'Specialties',
      'Bio',
      'Hourly rate',
      'Commission (%)',
      'HR notes',
    ]);
    expect(s.field('status')).toBeNull();
    expect(s.field('is_bookable').checked).toBe(true);
    expect([s.field('hire_date').readonly, picked(s.field('hire_date'))]).toEqual([true, '']);
    expect(s.field('first_name').getAttribute('mode')).toBe('md');
  });

  it('picks the role among the active ones and the Hub user among the accounts, searching the server', async () => {
    const s = await setup();
    expect([s.field('role_id').value, s.field('user_id').value]).toEqual(['No role', 'No Hub access']);
    expect(await s.choices('role_id')).toEqual([
      ['', 'No role'],
      ['r1', 'Stylist'],
      ['r2', 'Receptionist'],
    ]);
    expect(s.sent()).toContainEqual({ method: 'GET', path: '/api/staff/roles', query: { is_active: 'true', sort: 'name', limit: '100' }, body: undefined });
    expect(await s.choices('user_id')).toEqual([
      ['', 'No Hub access'],
      ['4', 'Ana López'],
      ['9', 'Bea Ruiz'],
    ]);
    expect(s.sent()).toContainEqual({ method: 'GET', path: '/api/staff/accounts', query: { limit: '100' }, body: undefined });
  });

  it('asks the server again as the person types, without the «none» choice', async () => {
    const s = await setup();
    expect(await s.choices('role_id', 'sty')).toEqual([
      ['r1', 'Stylist'],
      ['r2', 'Receptionist'],
    ]);
    expect(s.sent()).toContainEqual({ method: 'GET', path: '/api/staff/roles', query: { is_active: 'true', sort: 'name', limit: '100', search: 'sty' }, body: undefined });
    expect((await s.choices('user_id', 'bea')).map(([id]) => id)).toEqual(['4', '9']);
  });

  it('Role and Hub user empty with their «none» choice (no Clear button), and say «No results»', async () => {
    const s = await setup();
    for (const name of ['role_id', 'user_id']) {
      expect([s.combo(name)?.props('label'), s.combo(name)?.props('clearable'), s.combo(name)?.props('emptyLabel')], name).toEqual([
        name === 'role_id' ? 'Role' : 'Hub user',
        false,
        'No results',
      ]);
    }
    await s.choose('role_id', 'r1');
    expect(s.field('role_id').value).toBe('Stylist');
    await s.choose('role_id', '');
    expect(s.field('role_id').value).toBe('No role');
  });

  it('a 422 on the role goes under its field', async () => {
    const s = await setup(null, {
      routes: { '/api/staff/members': [422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { role_id: 'That role is not active.' } } }] },
    });
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await s.choose('role_id', 'r1');
    await click(s.save());
    expect(s.combo('role_id')?.props('errorText')).toBe('That role is not active.');
    expect(s.field('role_id').classList.contains('ion-invalid')).toBe(true);
  });

  it('says why to link a Hub user while there is none, and stops saying it once one is chosen', async () => {
    const s = await setup();
    expect(s.inDoc('staff-member-form-hub-user-hint')?.textContent).toContain('counter sales go to whoever is signed in');
    await s.choose('user_id', '9');
    expect(s.field('user_id').value).toBe('Bea Ruiz');
    expect(s.inDoc('staff-member-form-hub-user-hint')).toBeNull();
  });

  it('marks the first and last name until they are typed, then sends staff.member.create and closes', async () => {
    const s = await setup();
    expect(await markedOnPress(s.save())).toEqual(['first_name', 'last_name']);
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await s.choose('user_id', '9');
    await s.choose('role_id', 'r1');
    await ionValue(s.field('hourly_rate'), '12,50', 'ionInput');
    await ionValue(s.field('commission_rate'), '10', 'ionInput');
    await ionChecked(s.field('is_bookable'), false);
    expect(s.save().disabled).toBe(false);
    await click(s.save());
    expect(s.posts()).toEqual([
      {
        method: 'POST',
        path: '/api/staff/members',
        query: {},
        body: {
          first_name: 'Bea',
          last_name: 'Ruiz',
          email: '',
          phone: '',
          employee_number: '',
          is_bookable: false,
          color: '',
          specialties: '',
          bio: '',
          role_id: 'r1',
          user_id: '9',
          hourly_rate: 1250,
          commission_rate: '10',
          notes: '',
          attempt_key: expect.stringMatching(/^staff-member-/),
        },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('takes the commission in a text field with the decimal keyboard: «7,5» typed in Spanish is 7.5 %, never 75 %', async () => {
    const s = await setup(null, { locale: 'es' });
    const commission = s.field('commission_rate') as Control & { type?: string; inputmode?: string };
    expect([commission.type, commission.inputmode]).toEqual(['text', 'decimal']);
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await ionValue(commission, '7,5', 'ionInput');
    await click(s.save());
    expect(s.posts()[0].body).toMatchObject({ commission_rate: '7.5' });
  });

  it('a 422 goes under its field, the dialog stays open with what was typed', async () => {
    const s = await setup(null, {
      routes: {
        '/api/staff/members': [422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { email: 'Enter a valid email address.' } } }],
      },
    });
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await ionValue(s.field('email'), 'bea@', 'ionInput');
    await click(s.save());
    expect(s.field('email').errorText).toBe('Enter a valid email address.');
    expect(s.field('email').classList.contains('ion-invalid')).toBe(true);
    expect(s.field('first_name').value).toBe('Bea');
    expect(s.wrapper.emitted('update:open')?.at(-1)).not.toEqual([false]);
  });

  it('a Hub user already linked (409) is said under it, naming who holds it, until another is chosen', async () => {
    const message = 'That Hub user is already linked to Ana López. A Hub user can belong to one team member only.';
    const refused = { error: { code: 'staff.user_already_linked', message, fields: { user_id: message } } };
    const s = await setup(null, { routes: { '/api/staff/members': [409, refused] } });
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await s.choose('user_id', '4');
    await click(s.save());
    const said = () => [s.field('user_id').errorText || '', s.inDoc('staff-member-form-error')?.textContent ?? null];
    expect(said()).toEqual([message, null]);
    s.field('user_id').dispatchEvent(new Event('input', { bubbles: true }));
    await s.choose('user_id', '');
    expect(said()).toEqual(['', null]);
  });

  it('without the pay permission there are no pay fields and no pay is sent', async () => {
    const s = await setup(null, { session: { ...MANAGER, permissions: MANAGER.permissions.filter((p) => p !== 'staff.view_compensation') } });
    for (const name of ['hourly_rate', 'commission_rate', 'notes']) expect(s.field(name), name).toBeNull();
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
    await click(s.save());
    expect(s.posts()[0].body).not.toHaveProperty('hourly_rate');
  });
});

describe('MemberFormModal: who may open it', () => {
  it('an employee never gets here (no «+», no row to open), and reads no account', async () => {
    const s = await setup(null, { session: EMPLOYEE });
    expect(s.sent().some((c) => c.path === '/api/staff/accounts')).toBe(false);
  });
});

describe('MemberFormModal: fields refused with the same words (hub#888)', () => {
  // A new record's fields, each refused under its own key; Role and Hub user are Combos, named by the key of their id.
  const KEYS = ['first_name', 'last_name', 'email', 'phone', 'employee_number', 'role_id', 'user_id', 'hire_date', 'color', 'specialties', 'bio', 'hourly_rate', 'commission_rate', 'notes'];
  itTellsTheCorrectedFieldApart(KEYS, async (locale, refusal) => {
    const s = await setup(null, { locale, routes: { '/api/staff/members': [422, refusal] } });
    const send = async () => {
      await ionValue(s.field('first_name'), 'Bea', 'ionInput');
      await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
      await click(s.save());
    };
    return { field: s.field, send, settle };
  }, 'last_name');
});

describe('MemberFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('staff-member-form'),
      change: () => ionValue(s.field('first_name'), 'Ana', 'ionInput'),
      restore: () => ionValue(s.field('first_name'), '', 'ionInput'),
    });
  });
});
