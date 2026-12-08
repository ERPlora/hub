// Staff → Commissions (WORKBOOK «Pantallas · Comisiones»; STAFF-F21 step 3): what each professional sold
// in a period (refunds taken off) and the commission it earns them, from the live
// `staff.commission.report`. The period is «Today» to begin with, then Yesterday, This week, This month or
// a range of one's own (prefilled with the period on screen); the server counts it in business days and
// judges the range (its 422 goes under «To»). Above the list, what the period sold and its commissions;
// a professional who no longer works here but sold in the period is marked. Whoever reads the team follows it:
// the server answers someone without the team's pay only their own line; a business without Sales is told why
// there is nothing to show.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { pick as pickIn, picked } from '../../../../base/frontend/__tests__/date-time-fields';
import { BUSINESS, business, EMPLOYEE, errorFrame, JAPANESE, type MountOptions, mountStaff, POLISH } from '../__tests__/mount-staff';
import type { CommissionReportOut } from '../operations/commissions';
import CommissionsPage from './CommissionsPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'staff.commission.report';
const REPORT: CommissionReportOut = {
  date_from: '2026-08-19',
  date_to: '2026-08-19',
  sales_available: true,
  rows: [
    { member_id: 'm1', full_name: 'Ana López', role_name: 'Stylist', status: 'active', commission_rate: '15.00', sold: 2721, commission: 408 },
    { member_id: 'm2', full_name: 'Bea Ruiz', role_name: null, status: 'on_leave', commission_rate: '0.00', sold: 0, commission: 0 },
    { member_id: 'm3', full_name: 'Dora Gil', role_name: 'Barber', status: 'terminated', commission_rate: '12.50', sold: 1012, commission: 127 },
  ],
  total_sold: 3733,
  total_commission: 535,
};

type Control = HTMLElement & { value?: unknown; label?: string; errorText?: string; fill?: string };

const CHOICES = ['today', 'yesterday', 'this_week', 'this_month', 'custom'];

async function setup(options: MountOptions = {}, live = true) {
  const m = await mountStaff(CommissionsPage, { path: '/staff/commissions', ...options });
  if (live) await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="staff-commissions-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  const control = (testid: string) => m.find(testid).element as Control;
  /** What a period button says (Ionic renders its label inside). */
  const chip = (value: string) =>
    m.find(`staff-commissions-period-${value}`).element.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  async function pick(value: string): Promise<void> {
    const segment = m.find('staff-commissions-period').element;
    (segment as Control).value = value;
    segment.dispatchEvent(new CustomEvent('ionChange', { detail: { value }, bubbles: true }));
    await m.reopen();
  }
  /** Picks `day` in the day field of `testid`; the report follows it on the stream it reopens. */
  async function pickDay(testid: string, day: string): Promise<void> {
    await pickIn(m.find(testid).element, day);
    await m.reopen();
  }
  return { ...m, table, prop, rows, cells, control, chip, pick, pickDay, report: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('CommissionsPage', () => {
  it('follows today to begin with and paints each one: name, role, sold, rate and commission', async () => {
    // flow: STAFF-F21 (paso 3: la comisión del día)
    const s = await setup();
    await s.result(BUSINESS, business());
    expect(s.report()).toEqual([{ period: 'today' }]);
    await s.show(REPORT);
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['full_name', 'Name'],
      ['role_name', 'Role'],
      ['sold', 'Production'],
      ['commission_rate', 'Commission %'],
      ['commission', 'Commission'],
    ]);
    expect(s.cells(0)).toEqual(['Ana López', 'Stylist', '€27.21', '15 %', '€4.08']);
    expect(s.cells(1)).toEqual(['Bea Ruiz', '—', '€0.00', '0 %', '€0.00']);
    expect(s.cells(2)[0]).toContain('Dora Gil');
    expect(s.cells(2)[0]).toContain('No longer works here');
    expect(s.cells(2).slice(1)).toEqual(['Barber', '€10.12', '12.5 %', '€1.27']);
    expect(s.wrapper.findAll('[data-testid="staff-commissions-left"]')).toHaveLength(1);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Staff');
    expect((s.wrapper.findComponent(AppPage).props('tabs') ?? []).map((t: { id: string }) => t.id)).toContain('commissions');
  });

  it('someone deactivated who sold in the period is marked «Inactive»', async () => {
    const s = await setup();
    const eva = { member_id: 'm4', full_name: 'Eva Sanz', role_name: null, status: 'inactive' as const, commission_rate: '10.00', sold: 500, commission: 50 };
    await s.show({ ...REPORT, rows: [eva], total_sold: 500, total_commission: 50 });
    expect(s.cells(0)[0]).toContain('Inactive');
    expect(s.find('staff-commissions-left').exists()).toBe(false);
  });

  it('on a phone, the name with its mark and the commission; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.result(BUSINESS, business());
    await s.show(REPORT);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Commission']);
    const [name, commission] = s.cells(2);
    expect([name.includes('Dora Gil'), name.includes('No longer works here'), commission]).toEqual([true, true, '€1.27']);
    expect(await openRow(s.wrapper, 'm1')).toEqual({ Role: 'Stylist', Production: '€27.21', 'Commission %': '15 %' });
  });

  it('above the list, what the period sold and its commissions, and the days it counts', async () => {
    const s = await setup();
    await s.result(BUSINESS, business());
    expect(s.find('staff-commissions-total-sold').text()).toContain('…');
    await s.show({ ...REPORT, date_from: '2026-08-17' });
    expect(s.find('staff-commissions-total-sold').text()).toMatch(/^Production\s*€37\.33$/);
    expect(s.find('staff-commissions-total-commission').text()).toMatch(/^Commissions\s*€5\.35$/);
    expect(s.find('staff-commissions-days').text()).toBe('08/17/2026 – 08/19/2026');
    await s.result(OP, REPORT, {}, 2);
    expect(s.find('staff-commissions-days').text()).toBe('08/19/2026');
  });

  it('Yesterday, This week and This month change what it follows; the server counts them', async () => {
    const s = await setup();
    await s.show(REPORT);
    expect((s.control('staff-commissions-period') as Control).value).toBe('today');
    expect(CHOICES.map((value) => s.chip(value))).toEqual(['Today', 'Yesterday', 'This week', 'This month', 'Custom']);
    await s.pick('this_week');
    expect(s.report()).toEqual([{ period: 'this_week' }]);
    await s.pick('yesterday');
    expect(s.report()).toEqual([{ period: 'yesterday' }]);
  });

  it('Custom: «From» and «To», prefilled with the days on screen; each change goes to the server', async () => {
    const s = await setup();
    await s.show({ ...REPORT, date_from: '2026-08-17' });
    expect(s.find('staff-commissions-from').exists()).toBe(false);
    await s.pick('custom');
    const from = s.control('staff-commissions-from');
    expect([from.label, picked(from), from.value, from.getAttribute('mode'), from.fill]).toEqual(['From', '2026-08-17', '08/17/2026', 'md', 'outline']);
    expect([s.control('staff-commissions-to').label, picked(s.control('staff-commissions-to'))]).toEqual(['To', '2026-08-19']);
    expect(s.report()).toEqual([{ date_from: '2026-08-17', date_to: '2026-08-19' }]);
    await s.pickDay('staff-commissions-from', '2026-08-01');
    expect(s.report()).toEqual([{ date_from: '2026-08-01', date_to: '2026-08-19' }]);
    await s.pick('this_month');
    expect(s.report()).toEqual([{ period: 'this_month' }]);
    expect(s.find('staff-commissions-from').exists()).toBe(false);
  });

  it('on a phone, the same five choices in a select (the strip would hide «Custom» past the edge); picking one there follows it', async () => {
    const s = await setup();
    await s.show(REPORT);
    const select = s.find('staff-commissions-period-select');
    expect(select.findAll('ion-select-option').map((o) => [(o.element as Control).value, o.text()])).toEqual([
      ['today', 'Today'],
      ['yesterday', 'Yesterday'],
      ['this_week', 'This week'],
      ['this_month', 'This month'],
      ['custom', 'Custom'],
    ]);
    const control = select.element as Control;
    expect([control.value, control.label, control.getAttribute('mode'), control.fill]).toEqual(['today', 'Period', 'md', 'outline']);
    control.value = 'custom';
    select.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'custom' } }));
    await s.reopen();
    // One control in two shapes: the strip follows the select, and «Custom» opens the days here too.
    expect((s.control('staff-commissions-period') as Control).value).toBe('custom');
    expect(s.report()).toEqual([{ date_from: '2026-08-19', date_to: '2026-08-19' }]);
  });

  it('a «To» before «From»: the server’s word goes under «To» and the list waits', async () => {
    const s = await setup();
    await s.show(REPORT);
    await s.pick('custom');
    await s.pickDay('staff-commissions-to', '2026-08-01');
    const error = { code: 'invalid_payload', message: 'Invalid parameters.', fields: { date_to: 'The end date cannot be before the start date.' } };
    s.net.lastStream().push(`event: error\ndata: ${JSON.stringify({ id: s.subId(OP), error })}\n\n`);
    await s.reopen();
    expect(s.control('staff-commissions-to').errorText).toBe('The end date cannot be before the start date.');
    expect(s.prop('error')).toBeUndefined();
  });

  it('nobody on the team can earn a commission yet: says so', async () => {
    const s = await setup();
    await s.show({ ...REPORT, rows: [], total_sold: 0, total_commission: 0 });
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No one on the team can earn a commission yet.');
  });

  it('loading, then a failure the list says with «Retry»', async () => {
    const s = await setup();
    expect(s.prop('loading')).toBe(true);
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await s.reopen();
    expect(s.prop('error')).toBe('msg boom');
    expect(s.prop<{ retry: string }>('labels').retry).toBe('Retry');
  });

  it('a business without Sales: commissions come from the sales, and no list', async () => {
    const s = await setup();
    await s.show({ ...REPORT, sales_available: false, rows: [], total_sold: 0, total_commission: 0 });
    expect(s.find('staff-commissions-no-sales').text()).toContain('Commissions come from the sales');
    expect(s.find('staff-commissions-no-sales').text()).toContain('Turn on Sales to see what each professional earned.');
    expect(s.table().exists()).toBe(false);
    expect(s.find('staff-commissions-total-sold').exists()).toBe(false);
  });

  it('an employee follows it too, and paints the one line the server gives her', async () => {
    // flow: STAFF-F21 (la línea propia de quien no ve la paga del equipo)
    const s = await setup({ session: EMPLOYEE });
    await s.result(BUSINESS, business());
    expect(s.report()).toEqual([{ period: 'today' }]);
    await s.show({ ...REPORT, rows: [REPORT.rows[0]], total_sold: 2721, total_commission: 408 });
    expect(s.find('staff-commissions-forbidden').exists()).toBe(false);
    expect(s.rows()).toHaveLength(1);
    expect(s.cells(0)).toEqual(['Ana López', 'Stylist', '€27.21', '15 %', '€4.08']);
    expect(s.find('staff-commissions-total-commission').text()).toContain('€4.08');
  });

  it('without reading the team: «You do not have permission», and nothing followed', async () => {
    const session = { ...EMPLOYEE, permissions: EMPLOYEE.permissions.filter((p) => p !== 'staff.view') };
    const s = await setup({ session }, false);
    expect(s.find('staff-commissions-forbidden').text()).toContain('You do not have permission');
    expect(s.report()).toEqual([]);
    expect(s.table().exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(BUSINESS, business());
    await s.show(REPORT);
    expect(CHOICES.map((value) => s.chip(value))).toEqual(['Hoy', 'Ayer', 'Esta semana', 'Este mes', 'Personalizado']);
    expect(s.find('staff-commissions-total-sold').text()).toMatch(/^Producción\s*37,33\s€$/);
    expect(s.find('staff-commissions-total-commission').text()).toMatch(/^Comisiones\s*5,35\s€$/);
    expect(s.find('staff-commissions-days').text()).toBe('19/08/2026');
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Nombre', 'Rol', 'Producción', 'Comisión %', 'Comisión']);
    // Intl puts a no-break space before the euro sign.
    expect(s.cells(0).slice(2)).toEqual(['27,21 €', '15 %', '4,08 €']);
    expect(s.cells(2)[0]).toContain('Ya no trabaja aquí');
  });
});

describe('CommissionsPage: the business\'s currency (staff-business-currency)', () => {
  const plain = (text: string) => text.replace(/\s/g, ' ');

  it('a business in Poland sees what each one sold and earned, and the totals, in złoty', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(BUSINESS, business(POLISH));
    await s.show(REPORT);
    expect(s.cells(0).slice(2).map(plain)).toEqual(['27,21 zł', '15 %', '4,08 zł']);
    expect(plain(s.find('staff-commissions-total-sold').text())).toMatch(/^Producción\s*37,33 zł$/);
    expect(plain(s.find('staff-commissions-total-commission').text())).toMatch(/^Comisiones\s*5,35 zł$/);
    expect(s.wrapper.text()).not.toContain('€');
  });

  it('a business in Japan sees whole yen', async () => {
    const s = await setup();
    await s.result(BUSINESS, business(JAPANESE));
    await s.show({ ...REPORT, rows: [{ ...REPORT.rows[0], sold: 2721, commission: 408 }], total_sold: 2721, total_commission: 408 });
    expect(s.cells(0).slice(2)).toEqual(['¥2,721', '15 %', '¥408']);
  });

  it('until the business answers, amounts are dashes, never euros', async () => {
    const s = await setup();
    await s.show(REPORT);
    expect(s.cells(0).slice(2)).toEqual(['—', '15 %', '—']);
    expect(s.find('staff-commissions-total-sold').text()).toMatch(/^Production\s*—$/);
  });
});

describe('CommissionsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them', async () => {
    const s = await setup();
    await s.show(REPORT);
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

// The commissions hand their table the list of the report (BASE-F138, REPORTS-F09): «Download» and «Analyze» read the
// lines of the period with the search and the order the table has set.
describe('CommissionsPage: the query of the list', () => {
  it('is the lines of the period with the search and the order the table has set', async () => {
    const s = await setup();
    await s.show(REPORT);
    expect(s.prop('listQuery')).toEqual({ operation: 'staff.commission.list', params: { period: 'today' } });
    s.table().vm.$emit('update:search', ' ana ');
    s.table().vm.$emit('sortChange', { sort: 'sold', dir: 'desc' });
    await s.pick('this_week');
    expect(s.prop('listQuery')).toEqual({ operation: 'staff.commission.list', params: { period: 'this_week', search: 'ana', sort: '-sold' } });
    s.table().vm.$emit('sortChange', { sort: 'full_name', dir: 'asc' });
    await s.pick('custom');
    expect(s.prop('listQuery')).toEqual({
      operation: 'staff.commission.list',
      params: { date_from: REPORT.date_from, date_to: REPORT.date_to, search: 'ana', sort: 'full_name' },
    });
  });
});
