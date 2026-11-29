// STAFF-F02, F03 — «Edit · {name}» from a row: the dialog reads the record and its pay, keeps what is typed before
// they arrive, saves only what changed and says on top what the server refuses.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { type Control, DETAIL, ROUTES, ROW, setup } from '../__tests__/member-form';
import { BUSINESS, business, click, ionValue, mountStaff, page, settle } from '../__tests__/mount-staff';
import MemberFormModal from './MemberFormModal.vue';

describe('MemberFormModal: Edit · {name} (STAFF-F02, F03)', () => {
  it('is named after the person, reads the record and its pay, and fills the form with them', async () => {
    const s = await setup(ROW);
    expect(s.inDoc('staff-member-form')?.getAttribute('aria-label')).toBe('Edit · Ana López');
    expect(s.sent().filter((c) => c.method === 'GET').map((c) => [c.path, c.query])).toEqual([
      ['/api/staff/members/detail', { id: 'm1' }],
      ['/api/staff/members/compensation', { id: 'm1', limit: '1' }],
      ['/api/staff/accounts', { user_id: '4', limit: '1' }],
    ]);
    // The role and the Hub user the record holds, by name.
    expect([s.field('role_id').value, s.field('user_id').value, picked(s.field('hire_date')), s.field('hire_date').value]).toEqual(['Barber', 'Ana López', '2024-02-01', '02/01/2024']);
    expect([s.field('first_name').value, s.field('booking_buffer').value, s.field('bio').value, s.field('hourly_rate').value, s.field('commission_rate').value, s.field('notes').value]).toEqual([
      'Ana',
      '10',
      'Ten years.',
      '12.50',
      '12.5',
      'Mornings.',
    ]);
  });

  // Closing the panel while the record loads drops that read: a late answer never fills the
  // form opened next.
  it('a record that answers after the panel closed never fills the next form', async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const m = await mountStaff(MemberFormModal, { props: { open: false, member: ROW } });
    m.net.onApi(async ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      if (path === '/api/staff/members/detail') await held;
      const [status, body] = ROUTES[path] ?? [404, { error: { code: 'not_found', message: 'Not found' } }];
      return Response.json(body, { status });
    });
    await m.wrapper.setProps({ open: true });
    await settle();
    expect(m.inDoc('staff-member-form-loading')).not.toBeNull();
    await m.wrapper.setProps({ open: false });
    await settle();
    await m.wrapper.setProps({ member: null, open: true });
    await settle();
    release();
    await settle();
    await settle();
    const field = (name: string) => m.inDoc(`staff-member-form-${name}`) as Control;
    expect(m.inDoc('staff-member-form')?.getAttribute('aria-label')).toBe('New');
    expect([field('first_name').value, field('email').value, field('bio').value]).toEqual(['', '', '']);
    expect(m.inDoc('staff-member-form-loading')).toBeNull();
  });

  // hub#1347: the row is painted at once and the fields take what is typed; the record, when it arrives, fills only
  // what the person has not touched (React Hook Form's keepDirtyValues, Salesforce's lightning-input-field), so what
  // was typed is never lost and Save sends it.
  describe('typed before the record arrives (hub#1347)', () => {
    async function openHoldingTheRecord(routes: Record<string, [number, unknown]> = {}) {
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const m = await mountStaff(MemberFormModal, { props: { open: false, member: ROW } });
      const answers = { ...ROUTES, ...routes };
      m.net.onApi(async ({ url }) => {
        const path = new URL(url, 'http://a.localhost').pathname;
        if (path === '/api/staff/members/detail') await held;
        const [status, body] = answers[path] ?? [404, { error: { code: 'not_found', message: 'Not found' } }];
        return Response.json(body, { status });
      });
      await m.live();
      await m.result(BUSINESS, business());
      await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
      await m.wrapper.setProps({ open: true });
      await settle();
      expect(m.inDoc('staff-member-form-loading')).not.toBeNull();
      const field = (name: string) => m.inDoc(`staff-member-form-${name}`) as Control;
      const combo = (name: string) => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === `staff-member-form-${name}`)!;
      async function arrive() {
        release();
        await settle();
        await settle();
        expect(m.inDoc('staff-member-form-loading')).toBeNull();
      }
      const posts = () => m.sent().filter((c) => c.method === 'POST');
      return { ...m, field, combo, arrive, posts };
    }

    it('a field typed meanwhile keeps what was typed; the untouched ones take the record; Save sends the typed one', async () => {
      const s = await openHoldingTheRecord();
      await ionValue(s.field('email'), 'ana.changed@example.com', 'ionInput');
      await s.arrive();
      expect([s.field('email').value, s.field('phone').value, s.field('bio').value, s.field('hourly_rate').value]).toEqual([
        'ana.changed@example.com',
        '600',
        'Ten years.',
        '12.50',
      ]);
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts()).toEqual([
        { method: 'POST', path: '/api/staff/members/update', query: {}, body: { id: 'm1', email: 'ana.changed@example.com' } },
      ]);
    });

    it('a role and a Hub user chosen meanwhile stay chosen, by their names, and are sent', async () => {
      const s = await openHoldingTheRecord();
      s.combo('role_id').vm.$emit('update:modelValue', { id: 'r1', label: 'Stylist' });
      s.combo('user_id').vm.$emit('update:modelValue', { id: '9', label: 'Bea Ruiz' });
      await settle();
      await s.arrive();
      expect([s.field('role_id').value, s.field('user_id').value]).toEqual(['Stylist', 'Bea Ruiz']);
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', role_id: 'r1', user_id: '9' }]);
    });

    // Each name follows its own field: choosing one of the two never decides the other's name.
    it('a role chosen alone meanwhile keeps its name; the Hub user, untouched, is named from the record', async () => {
      const s = await openHoldingTheRecord();
      s.combo('role_id').vm.$emit('update:modelValue', { id: 'r1', label: 'Stylist' });
      await settle();
      await s.arrive();
      expect([s.field('role_id').value, s.field('user_id').value]).toEqual(['Stylist', 'Ana López']);
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', role_id: 'r1' }]);
    });

    it('a Hub user chosen alone meanwhile keeps its name; the role, untouched, takes its name from the record', async () => {
      const newer = { ...DETAIL, role_id: 'r2', role_name: 'Receptionist' };
      const s = await openHoldingTheRecord({ '/api/staff/members/detail': [200, newer] });
      s.combo('user_id').vm.$emit('update:modelValue', { id: '9', label: 'Bea Ruiz' });
      await settle();
      await s.arrive();
      expect([s.field('role_id').value, s.field('user_id').value]).toEqual(['Receptionist', 'Bea Ruiz']);
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', user_id: '9' }]);
    });

    it('what was not touched takes the record even where the row was behind it (role by its name), and sends nothing', async () => {
      const newer = { ...DETAIL, phone: '611', role_id: 'r1', role_name: 'Stylist' };
      const s = await openHoldingTheRecord({ '/api/staff/members/detail': [200, newer] });
      await ionValue(s.field('email'), 'ana.changed@example.com', 'ionInput');
      await s.arrive();
      expect([s.field('phone').value, s.field('role_id').value, s.field('user_id').value]).toEqual(['611', 'Stylist', 'Ana López']);
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', email: 'ana.changed@example.com' }]);
    });

    it('a rate typed meanwhile stays as typed and is sent', async () => {
      const s = await openHoldingTheRecord();
      await ionValue(s.field('hourly_rate'), '15', 'ionInput');
      await s.arrive();
      expect(s.field('hourly_rate').value).toBe('15');
      await click(s.inDoc('staff-member-form-submit'));
      expect(s.posts().map((c) => c.body)).toEqual([{ id: 'm1', hourly_rate: 1500 }]);
    });
  });

  it('a linked account that no longer has access to this business says so, instead of an id', async () => {
    const s = await setup(ROW, { routes: { '/api/staff/accounts': [200, page([])] } });
    expect(s.field('user_id').value).toBe('No access to this business');
  });

  it('offers Active, On leave and Inactive as Status', async () => {
    const s = await setup(ROW);
    expect(s.options('status')).toEqual([
      ['active', 'Active'],
      ['on_leave', 'On leave'],
      ['inactive', 'Inactive'],
    ]);
  });

  it('saves only what changed with staff.member.update; «No Hub access» unlinks with null', async () => {
    const s = await setup(ROW);
    await ionValue(s.field('phone'), '611', 'ionInput');
    await s.choose('user_id', '');
    await ionValue(s.field('status'), 'on_leave');
    await pick(s.field('hire_date'), '2024-03-01');
    await click(s.save());
    expect(s.posts()).toEqual([
      { method: 'POST', path: '/api/staff/members/update', query: {}, body: { id: 'm1', phone: '611', user_id: null, status: 'on_leave', hire_date: '2024-03-01' } },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('putting someone Inactive with live time off (409) is said on top', async () => {
    const message = 'That member has pending or approved time off that has not ended. Resolve it first.';
    const s = await setup(ROW, { routes: { '/api/staff/members/update': [409, { error: { code: 'staff.active_time_off', message } }] } });
    await ionValue(s.field('status'), 'inactive');
    await click(s.save());
    expect(s.inDoc('staff-member-form-error')?.textContent).toContain(message);
  });

  it('a record that cannot be read says so in the dialog and Save stays off', async () => {
    const s = await setup(ROW, { routes: { '/api/staff/members/detail': [404, { error: { code: 'not_found', message: 'That staff member does not exist in this business.' } }] } });
    expect(s.inDoc('staff-member-form-load-error')?.textContent).toContain('That staff member does not exist in this business.');
    expect(s.save().disabled).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup(ROW, { locale: 'es' });
    expect(s.inDoc('staff-member-form')?.getAttribute('aria-label')).toBe('Editar · Ana López');
    expect([s.field('employee_number').label, s.field('user_id').label, s.field('booking_buffer').label]).toEqual([
      'Nº de empleado',
      'Usuario del Hub',
      'Margen entre citas (min)',
    ]);
  });

  it('a new record speaks Spanish in its pickers too', async () => {
    const s = await setup(null, { locale: 'es' });
    expect([s.field('role_id').value, s.field('user_id').value]).toEqual(['Sin rol', 'Sin acceso al Hub']);
    expect((await s.choices('role_id'))[0]).toEqual(['', 'Sin rol']);
    expect(s.combo('role_id')?.props('emptyLabel')).toBe('Sin resultados');
  });
});
