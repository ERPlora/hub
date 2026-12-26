// APPOINTMENT-F12, F14: «New repeating appointment» asks for Customer, Services, Professional, Repeats,
// Day of the week (weekly and fortnightly only), Starts on, Time, «Duration (min)», «Ends on (optional)» and
// «Number of appointments (optional)», and «Create repeating appointment» creates it and books its window. «Edit
// repeating appointment» applies from a date on, says how many booked appointments it reaches and how
// many charged ones it leaves alone, and «Save from this occurrence on» sends only what changed.
import { Combo } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { pick, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import type { RecurringOut } from '../operations/series';
import { click, ionValue, mountAppointment, page, settle } from '../__tests__/mount-appointment';
import SeriesFormModal from './SeriesFormModal.vue';

type Control = HTMLElement & { label?: string; value?: unknown; disabled?: boolean; readonly?: boolean; required?: boolean };

const SERIES: RecurringOut = {
  id: 'r1',
  customer_id: 'c1',
  customer_name: 'Lucía Pérez',
  staff_id: 's1',
  staff_name: 'Ana López',
  services: [{ service_id: 'cut', name: 'Haircut' }],
  service_names: 'Haircut',
  frequency: 'weekly',
  day_of_week: 0,
  time: '10:00:00',
  duration_minutes: 30,
  start_date: '2026-10-19',
  end_date: null,
  max_occurrences: null,
  ends: 'No end',
  is_active: true,
  split_from_id: null,
  created_at: '2026-10-14T10:00:00+02:00',
};
const OUTCOME = { recurring: SERIES, booked: 13, already_booked: 0, skipped: [], next_from: null, to: '2027-01-12', upcoming_date: null };

async function setup(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountAppointment(SeriesFormModal, {
    props: { open: false, series: null, businessToday: '2026-10-14', ...props },
    locale,
  });
  m.answerBy({
    '/api/service/services/for_sale': [200, page([{ id: 'cut', name: 'Haircut', price: 2000, duration_minutes: 30, is_bookable: true }])],
    '/api/staff/members': [200, page([{ id: 's1', full_name: 'Ana López' }])],
    '/api/service/assignments/eligible': [200, page([])],
  });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`series-form-${name}`) as Control;
  const submit = () => m.inDoc('series-form-submit') as Control;
  const combo = (testid: string) => m.wrapper.findAllComponents(Combo).find((c) => c.props('testid') === testid)!;
  /** A new series' customer (Lucía), service (Haircut) and professional (Ana), as a person picks them. */
  async function pickWhoAndWhat() {
    m.wrapper.findComponent(CustomerSearch).vm.$emit('update:modelValue', { customer_id: 'c1', customer_name: 'Lucía Pérez', customer_tax_id: '', customer_address: '', customer_country: '' });
    await (combo('series-form-service-add').props('search') as (q: string) => Promise<unknown>)('');
    combo('series-form-service-add').vm.$emit('update:modelValue', { id: 'cut', label: 'Haircut' });
    combo('series-form-staff').vm.$emit('update:modelValue', { id: 's1', label: 'Ana López' });
    await settle();
  }
  /** Who and what, then every Wednesday from 19 October 2026 at 11:00. */
  async function weeklyFrom19October() {
    await pickWhoAndWhat();
    await ionValue(field('weekday'), 2);
    await pick(field('start_date'), '2026-10-19');
    await pick(field('time'), '11:00');
  }
  return { ...m, field, submit, combo, pickWhoAndWhat, weeklyFrom19October };
}

describe('SeriesFormModal: New repeating appointment', () => {
  it('proposes the professional’s own minutes for the services (Services · «Who does it»)', async () => {
    const s = await setup();
    s.answerBy({
      '/api/service/services/for_sale': [200, page([{ id: 'cut', name: 'Haircut', price: 2000, duration_minutes: 30, is_bookable: true }])],
      '/api/staff/members': [200, page([{ id: 's1', full_name: 'Ana López' }])],
      '/api/service/assignments/eligible': [200, page([{ member_id: 's1', full_name: 'Ana López', color: '', custom_duration: 45, custom_price: null, is_primary: true, duration: 45, price: 2000 }])],
    });
    await (s.combo('series-form-service-add').props('search') as (q: string) => Promise<unknown>)('');
    s.combo('series-form-service-add').vm.$emit('update:modelValue', { id: 'cut', label: 'Haircut' });
    s.combo('series-form-staff').vm.$emit('update:modelValue', { id: 's1', label: 'Ana López' });
    await settle();
    expect(s.field('minutes').value).toBe('45');
  });

  it('asks the old fields and creates the series, which books its window', async () => {
    const s = await setup();
    expect(s.inDoc('series-form')?.getAttribute('aria-label')).toBe('New repeating appointment');
    expect([s.field('frequency').label, s.field('weekday').label, s.field('start_date').label]).toEqual([
      'Repeats',
      'Day of the week',
      'Starts on',
    ]);
    expect([s.field('time').label, s.field('minutes').label]).toEqual(['Time', 'Duration (min)']);
    expect([s.field('end_date').label, s.field('max_occurrences').label]).toEqual([
      'Ends on (optional)',
      'Number of appointments (optional)',
    ]);
    await s.weeklyFrom19October();
    await ionValue(s.field('max_occurrences'), '6', 'ionInput');
    expect(s.field('minutes').value).toBe('30');
    s.answer(201, OUTCOME);
    await click(s.submit());
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([
      {
        method: 'POST',
        path: '/api/appointment/recurring',
        query: {},
        body: {
          customer_id: 'c1',
          services: [{ service_id: 'cut' }],
          staff_id: 's1',
          frequency: 'weekly',
          day_of_week: 2,
          start_date: '2026-10-19',
          time: '11:00',
          max_occurrences: 6,
        },
      },
    ]);
    expect(s.wrapper.emitted('outcome')?.[0]).toEqual([OUTCOME]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('a length and a number of appointments typed with a comma («1,5») are sent as typed, for the server to refuse under them, never dropped', async () => {
    const s = await setup();
    await s.weeklyFrom19October();
    await ionValue(s.field('minutes'), '1,5', 'ionInput');
    await ionValue(s.field('max_occurrences'), '1,5', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { duration_minutes: 'Enter a whole number.' } } });
    await click(s.submit());
    expect(s.sent().filter((call) => call.method === 'POST').at(-1)?.body).toMatchObject({ duration_minutes: '1,5', max_occurrences: '1,5' });
  });

  // The days and the time are the app's own pickers (never the device's), shown as read; only «Ends on» can be cleared.
  it('the days and the time are the app’s pickers, shown as read', async () => {
    const s = await setup();
    const fields = ['start_date', 'time', 'end_date'].map((name) => s.field(name));
    expect(fields.map((field) => [field.readonly, field.required])).toEqual([[true, true], [true, true], [true, false]]);
    await pick(s.field('start_date'), '2026-10-19');
    await pick(s.field('time'), '16:00');
    await pick(s.field('end_date'), '2026-12-21');
    expect(fields.map((field) => field.value)).toEqual(['10/19/2026', expect.stringMatching(/^4:00\sPM$/), '12/21/2026']);
    await pick(s.field('end_date'), '');
    expect(picked(s.field('end_date'))).toBe('');
  });

  it('an employee’s series is for herself only: the professional is her own record, fixed', async () => {
    const s = await setup({ ownStaff: { id: 's1', name: 'Ana López' } });
    expect(s.combo('series-form-staff').props('modelValue')).toEqual({ id: 's1', label: 'Ana López' });
    expect([s.combo('series-form-staff').props('disabled'), s.combo('series-form-staff').props('clearable')]).toEqual([true, false]);
  });

  it('has no day of the week for a daily or monthly series', async () => {
    const s = await setup();
    await ionValue(s.field('frequency'), 'monthly');
    expect(s.field('weekday')).toBeNull();
  });
});

describe('SeriesFormModal: Edit repeating appointment', () => {
  it('applies from a date, says what it reaches, and sends only what changed', async () => {
    const s = await setup({ series: SERIES, fromDate: '2026-11-02' });
    expect(s.inDoc('series-form')?.getAttribute('aria-label')).toBe('Edit repeating appointment');
    expect(picked(s.field('from_date'))).toBe('2026-11-02');
    expect(s.params('appointment.recurring.get')).toEqual([{ id: 'r1', from_date: '2026-11-02' }]);
    await s.live();
    await s.result('appointment.recurring.get', { ...SERIES, next_date: '2026-10-19', upcoming: 5, charged: 1, open_check: 0, started: 0 });
    expect(s.find('series-form-scope').text()).toContain('it reaches 5 booked appointments; 1 already charged will not be touched');
    expect(s.submit().textContent).toContain('Save from this occurrence on');
    await pick(s.field('time'), '12:30');
    s.answer(200, { recurring: SERIES, moved: 4, cancelled: 0, locked: 1, charged: 1, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
    await click(s.submit());
    expect(s.sent().filter((call) => call.method === 'POST')).toEqual([
      { method: 'POST', path: '/api/appointment/recurring/update', query: {}, body: { id: 'r1', from_date: '2026-11-02', time: '12:30' } },
    ]);
    expect(s.wrapper.emitted('updated')?.[0]).toEqual([
      { recurring: SERIES, moved: 4, cancelled: 0, locked: 1, charged: 1, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null },
      { id: 'r1', from_date: '2026-11-02', time: '12:30' },
    ]);
  });

  describe('«Duration (min)» says what will be saved', () => {
    const service = (id: string, name: string, minutes: number) => ({ id, name, price: 2000, duration_minutes: minutes, is_bookable: true, pricing_type: 'fixed' });
    const CATALOG = { cut: service('cut', 'Haircut', 30), colour: service('colour', 'Colour', 90) };
    const HERS = { cut: { s2: 40 }, colour: { s1: 105 } } as Record<string, Record<string, number>>;

    /** The series of a haircut with Ana, open to edit: Ana colours in 105 minutes, and Bea cuts in 40. */
    async function edit() {
      const s = await setup({ series: SERIES, fromDate: '2026-11-02' });
      s.net.onApi(({ url }) => {
        const asked = new URL(url, 'http://a.localhost');
        const one = CATALOG[asked.pathname.split('/').at(-1) as keyof typeof CATALOG];
        if (one) return Response.json(one);
        if (asked.pathname === '/api/service/services/for_sale') return Response.json(page(Object.values(CATALOG)));
        if (asked.pathname === '/api/staff/members') return Response.json(page([{ id: 's1', full_name: 'Ana López' }, { id: 's2', full_name: 'Bea Ruiz' }]));
        const doing = Object.entries(HERS[asked.searchParams.get('service_id') ?? ''] ?? {});
        return Response.json(page(doing.map(([member_id, duration]) => ({ member_id, duration, price: 2000 }))));
      });
      const add = async (id: 'cut' | 'colour') => {
        await (s.combo('series-form-service-add').props('search') as (q: string) => Promise<unknown>)('');
        s.combo('series-form-service-add').vm.$emit('update:modelValue', { id, label: CATALOG[id].name });
        await settle();
      };
      const remove = (id: string) => click(s.inDoc(`series-form-service-${id}`)!.querySelector('ion-button')!);
      const choose = async (staff: { id: string; label: string } | null) => {
        s.combo('series-form-staff').vm.$emit('update:modelValue', staff);
        await settle();
      };
      const save = async () => {
        s.answer(200, { recurring: SERIES, moved: 1, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
        await click(s.submit());
        return s.sent().filter((call) => call.method === 'POST').at(-1)?.body;
      };
      return { ...s, add, remove, choose, save };
    }

    it('other services: their minutes as the professional does them, left for the server to add up', async () => {
      const s = await edit();
      await s.remove('cut');
      await s.add('colour');
      expect(s.field('minutes').value).toBe('105');
      expect(await s.save()).toEqual({ id: 'r1', from_date: '2026-11-02', services: [{ service_id: 'colour' }] });
    });

    it('one service more: the one it already had counts too', async () => {
      const s = await edit();
      await s.add('colour');
      expect(s.field('minutes').value).toBe('135');
    });

    it('another professional alone changes nothing; with other services, they are hers', async () => {
      const s = await edit();
      await s.choose({ id: 's2', label: 'Bea Ruiz' });
      expect(s.field('minutes').value).toBe('30');
      await s.add('colour');
      expect(s.field('minutes').value).toBe('130');
    });

    it('with the professional cleared, the series keeps its own: the minutes are still hers', async () => {
      const s = await edit();
      await s.choose(null);
      await s.remove('cut');
      await s.add('colour');
      expect(s.field('minutes').value).toBe('105');
    });

    it('back to its services, back to its length', async () => {
      const s = await edit();
      await s.add('colour');
      await s.remove('colour');
      expect(s.field('minutes').value).toBe('30');
    });

    it('a length typed is kept when the services change after it, and sent', async () => {
      const s = await edit();
      await ionValue(s.field('minutes'), '50', 'ionInput');
      await s.remove('cut');
      await s.add('colour');
      expect(s.field('minutes').value).toBe('50');
      expect(await s.save()).toMatchObject({ services: [{ service_id: 'colour' }], duration_minutes: 50 });
    });

    it('with other services, the length the series had is sent when typed: the server would book theirs', async () => {
      const s = await edit();
      await s.remove('cut');
      await s.add('colour');
      await ionValue(s.field('minutes'), '30', 'ionInput');
      expect(await s.save()).toMatchObject({ services: [{ service_id: 'colour' }], duration_minutes: 30 });
    });

    it('a length typed with its services as they were is sent', async () => {
      const s = await edit();
      await ionValue(s.field('minutes'), '45', 'ionInput');
      expect(await s.save()).toEqual({ id: 'r1', from_date: '2026-11-02', duration_minutes: 45 });
    });

    it('a length typed while the minutes of the new services are still being asked for is kept', async () => {
      const s = await edit();
      await s.remove('cut');
      await (s.combo('series-form-service-add').props('search') as (q: string) => Promise<unknown>)('');
      s.combo('series-form-service-add').vm.$emit('update:modelValue', { id: 'colour', label: 'Colour' });
      await nextTick();
      await ionValue(s.field('minutes'), '50', 'ionInput');
      await settle();
      expect(s.field('minutes').value).toBe('50');
    });
  });

  // Closing the panel while what it reaches is still loading closes it for good; the answer
  // that arrives afterwards opens nothing.
  it('closed while it loads, it stays closed when the answer arrives', async () => {
    const s = await setup({ series: SERIES, fromDate: '2026-11-02' });
    await s.live();
    await s.wrapper.setProps({ open: false });
    await settle();
    await s.result('appointment.recurring.get', { ...SERIES, next_date: '2026-11-02', upcoming: 5, charged: 0, open_check: 0, started: 0 });
    await settle();
    expect(s.wrapper.props('open')).toBe(false);
    expect((s.wrapper.emitted('update:open') ?? []).filter(([open]) => open === true)).toEqual([]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ series: SERIES }, 'es');
    expect(s.inDoc('series-form')?.getAttribute('aria-label')).toBe('Editar cita periódica');
    expect([s.field('from_date').label, s.field('from_date').readonly, s.field('from_date').required]).toEqual(['Desde', true, false]);
    expect(s.field('minutes').label).toBe('Duración (min)');
  });
});

describe('SeriesFormModal: fields refused with the same words (hub#888)', () => {
  // Each field refused under its own key; the search that adds a service (ServicesField's Combo) says the refusal of
  // `services`.
  const FIELD_OF: Record<string, string> = { duration_minutes: 'minutes', services: 'service-add' };
  describe('a new series', () => {
    itTellsTheCorrectedFieldApart(['services', 'staff', 'start_date', 'time', 'duration_minutes', 'end_date', 'max_occurrences'], async (locale, refusal) => {
      const s = await setup({}, locale);
      await s.pickWhoAndWhat();
      await pick(s.field('start_date'), '2026-10-19');
      await pick(s.field('time'), '11:00');
      s.answer(422, refusal);
      return { field: (key) => s.field(FIELD_OF[key] ?? key), send: () => click(s.submit()), settle };
    }, 'end_date');
  });

  describe('a series edited from a date', () => {
    itTellsTheCorrectedFieldApart(['from_date', 'time'], async (locale, refusal) => {
      const s = await setup({ series: SERIES, fromDate: '2026-11-02' }, locale);
      await pick(s.field('time'), '12:30');
      s.answer(422, refusal);
      return { field: s.field, send: () => click(s.submit()), settle };
    });
  });
});

describe('SeriesFormModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('series-form'),
      change: () => pick(s.field('end_date'), '2026-12-21'),
      restore: () => pick(s.field('end_date'), ''),
    });
  });
});
