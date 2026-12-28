// Tips → Report (TIP-F13; WORKBOOK «Pantallas · Informe»): the team's tips of the period — Today to begin with, 7 or
// 30 days — live, by person or by shift (`tip.report.get`): the period's figures above, and a line per person (the
// unassigned last) or per clocked working day (those outside every day last), with how many and how much by card, in
// cash and other ways; «To pay», what is owed to the team as of today (`tip.payout.due`); «Export» saves what is on
// screen as CSV. Every state of the screen: loading, empty, error, reconnecting, Time clock off by shift, the app off and
// a session without the permission.
import { DataTable, EmptyState, StatCard } from '@erplora/ui/components';
import { columnHeaders, offeredRowActions, openRow, pressRowAction, rowCells } from '@erplora/ui/testing/data-table';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { BYE, errorFrame, flush, itPaintsTheTabsItsSessionOpens } from '../../../../base/frontend/__tests__/mount-in-shell';
import { EMPLOYEE, MANAGER, MANAGER_TABS, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import PayoutModal from '../components/PayoutModal.vue';
import TipFigures from '../components/TipFigures.vue';
import type { ReportOut, ReportRowOut } from '../operations';
import type { PendingOut } from '../operations/pools';
import ReportPage from './ReportPage.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const download = vi.hoisted(() => ({ saveCsv: vi.fn(async () => true) }));
vi.mock('../../../../base/frontend/lib/download', () => download);

const OP = 'tip.report.get';
const DUE_OP = 'tip.payout.due';
/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const TODAY = { date_from: '2026-11-25', date_to: '2026-11-25' };

const line = (member: string | null, fields: Partial<ReportRowOut> = {}): ReportRowOut => ({
  member_id: member,
  member_name: member ? `${member} Gil` : '',
  shift_id: null,
  clock_in_at: null,
  clock_out_at: null,
  card: 1000,
  cash: 250,
  other: 0,
  total: 1250,
  count: 3,
  ...fields,
});

const TOTALS = { card: 1000, cash: 1450, other: 0, total: 2450, count: 4 };
const BY_PERSON: ReportOut = {
  by: 'person',
  ...TODAY,
  shifts_available: true,
  rows: [line('Bea'), line(null, { card: 0, cash: 1200, total: 1200, count: 1 })],
  totals: TOTALS,
  voided: { card: 300, cash: 0, other: 0, total: 300, count: 1 },
};
const BY_SHIFT: ReportOut = {
  ...BY_PERSON,
  by: 'shift',
  rows: [
    line('Bea', { shift_id: 's1', clock_in_at: '2026-11-25T08:00:00Z', clock_out_at: '2026-11-25T16:30:00Z' }),
    line(null, { card: 0, cash: 1200, total: 1200, count: 1 }),
  ],
};

onTheTwentyFifth();
beforeEach(() => download.saveCsv.mockClear());

async function setup(locale: 'en' | 'es' = 'en', session = MANAGER, path = '/tip/report') {
  const m = await mountTip(ReportPage, { path, locale, session });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const cells = (i: number) => rowCells(m.wrapper, m.wrapper.findAll('[data-testid="tip-report-row"]')[i].attributes('data-id') ?? '');
  const figures = () => m.wrapper.findComponent(TipFigures).props('figures');
  const due = () => m.wrapper.findComponent(StatCard as unknown as Component).props() as Record<string, unknown>;
  const show = (report: ReportOut) => m.result(OP, report);
  async function fail(code: string) {
    m.net.lastStream().push(errorFrame(m.subId(OP), code));
    await flush();
  }
  async function choose(testid: string, value: string) {
    m.find(testid).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
    await m.reopen();
  }
  return { ...m, table, prop, cells, figures, due, show, fail, choose };
}

describe('ReportPage: the report', () => {
  itPaintsTheTabsItsSessionOpens(() => setup(), MANAGER_TABS);

  it('sits under «Tips»', async () => {
    const { wrapper } = await setup();
    expect(wrapper.findComponent(AppPage).props('title')).toBe('Tips');
  });

  it('follows today’s report by person, loading until the first result', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ by: 'person', ...TODAY }]);
    expect(s.prop('loading')).toBe(true);
    expect(s.prop<{ loading: string }>('labels').loading).toBe('Loading the report…');
    expect(s.figures()).toBeUndefined();
    await s.show(BY_PERSON);
    expect(s.prop('loading')).toBe(false);
  });

  it('paints the period’s figures and a line per person, the unassigned named so', async () => {
    const s = await setup();
    await s.show(BY_PERSON);
    expect(s.figures()).toEqual(TOTALS);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Person', 'Tips', 'By card', 'In cash', 'Other ways', 'Total']);
    expect(s.cells(0)).toEqual(['Bea Gil', '3', '€10.00', '€2.50', '€0.00', '€12.50']);
    expect(s.cells(1).slice(0, 2)).toEqual(['Unassigned', '1']);
    expect(s.table().props()).toMatchObject({ testid: 'tip-report' });
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the person, how many tips and the total; how they were paid waits under the row', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(BY_PERSON);
      expect(columnHeaders(s.wrapper)).toEqual(['Person', 'Tips', 'Total']);
      expect(await openRow(s.wrapper, 'Bea')).toEqual({ 'By card': '€10.00', 'In cash': '€2.50', 'Other ways': '€0.00' });
    });

    it('by shift, the working day waits under the row too', async () => {
      layOutPhone();
      const s = await setup();
      await s.choose('tip-report-by', 'shift');
      await s.show(BY_SHIFT);
      expect(columnHeaders(s.wrapper)).toEqual(['Person', 'Tips', 'Total']);
    });
  });

  it('by shift, a line per working day with its clock-in and clock-out, those outside every day named so', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'shift');
    expect(s.params(OP)).toEqual([{ by: 'shift', ...TODAY }]);
    await s.show(BY_SHIFT);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Person', 'Working day', 'Tips', 'By card', 'In cash', 'Other ways', 'Total']);
    expect(s.cells(0).slice(0, 2)).toEqual(['Bea Gil', expect.stringMatching(/^Nov 25, 2026, \d+:00\sAM – \d+:30\sPM$/)]);
    expect(s.cells(1).slice(0, 2)).toEqual(['Outside a clocked working day', '—']);
  });

  it('counts the period back from today: 7 days, 30 days', async () => {
    const s = await setup();
    await s.choose('tip-report-period', 'week');
    expect(s.params(OP)).toEqual([{ by: 'person', date_from: '2026-11-19', date_to: '2026-11-25' }]);
    await s.choose('tip-report-period', 'month');
    expect(s.params(OP)).toEqual([{ by: 'person', date_from: '2026-10-27', date_to: '2026-11-25' }]);
  });

  it('by shift without Time clock says so in place of the lines, and keeps the figures and the way back by person', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'shift');
    await s.show({ ...BY_SHIFT, shifts_available: false, rows: [] });
    expect(s.find('tip-report-no-shifts').text()).toContain('Time clock is not active');
    expect(s.find('tip-report-empty').exists()).toBe(false);
    expect(s.figures()).toEqual(TOTALS);
    await s.choose('tip-report-by', 'person');
    expect(s.params(OP)).toEqual([{ by: 'person', ...TODAY }]);
  });

  it('says «No tips in this period.» with none', async () => {
    const s = await setup();
    await s.show({ ...BY_PERSON, rows: [], totals: { card: 0, cash: 0, other: 0, total: 0, count: 0 } });
    expect((s.wrapper.findComponent(EmptyState as unknown as Component).props() as Record<string, unknown>).heading).toBe('No tips in this period.');
  });

  it('while the stream reconnects keeps the lines and says «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(BY_PERSON);
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.find('tip-report-reconnecting').text()).toBe('Reconnecting…');
    expect(s.cells(0)[0]).toBe('Bea Gil');
  });

  it('a read that fails is the table’s error with Retry; the app off replaces the report', async () => {
    const s = await setup();
    await s.fail('tip.boom');
    expect([s.prop('error'), s.prop<{ loadError: string }>('labels').loadError]).toEqual(['msg tip.boom', 'The report could not be loaded.']);
    await s.fail('app_inactive');
    expect(s.find('tip-report-inactive').exists()).toBe(true);
    expect(s.table().exists()).toBe(false);
    expect(s.find('tip-report-export').exists()).toBe(false);
  });

  it('a session without the permission is told so, with no lines, figures nor export', async () => {
    const s = await setup('en', EMPLOYEE);
    await s.fail('permission_denied');
    expect(s.find('tip-report-forbidden').exists()).toBe(true);
    expect(s.table().exists()).toBe(false);
    expect(s.wrapper.findComponent(TipFigures).exists()).toBe(false);
    expect(s.find('tip-report-export').exists()).toBe(false);
  });
});

describe('ReportPage: Export', () => {
  it('saves the lines on screen as CSV, named after the view and the days', async () => {
    const s = await setup();
    const exportButton = () => s.find('tip-report-export').element as HTMLIonButtonElement;
    expect(exportButton().disabled).toBe(true);
    await s.show(BY_PERSON);
    expect(exportButton().disabled).toBe(false);
    await s.find('tip-report-export').trigger('click');
    await flush();
    expect(download.saveCsv).toHaveBeenCalledOnce();
    const [filename, csv] = download.saveCsv.mock.calls[0] as unknown as [string, string];
    expect(filename).toBe('tips-by-person-2026-11-25.csv');
    expect(csv.split('\r\n').slice(0, 3)).toEqual(['Person,Tips,By card,In cash,Other ways,Total', 'Bea Gil,3,10.00,2.50,0.00,12.50', 'Unassigned,1,0.00,12.00,0.00,12.00']);
  });
});

const DUE: PendingOut = {
  rows: [
    { member_id: 'm-ana', member_name: 'Ana Gil', owed: 360, paid: 100, pending: 260 },
    { member_id: 'm-bea', member_name: 'Bea Gil', owed: 700, paid: 1000, pending: -300 },
  ],
  pending: 260,
};

describe('ReportPage: To pay', () => {
  it('offers «To pay» among the views, which has no period and leaves the report as it was', async () => {
    const s = await setup();
    const views = () => s.wrapper.findAll('[data-testid="tip-report-by"] ion-select-option').map((option) => option.text());
    expect(views()).toEqual(['By person', 'By shift', 'To pay']);
    await s.show(BY_PERSON);
    await s.choose('tip-report-by', 'due');
    expect(s.params(DUE_OP)).toEqual([{}]);
    expect(s.params(OP)).toEqual([{ by: 'person', ...TODAY }]);
    expect(s.find('tip-report-period').exists()).toBe(false);
    expect(s.wrapper.findComponent(TipFigures).exists()).toBe(false);
    await s.choose('tip-report-by', 'shift');
    expect(s.params(OP)).toEqual([{ by: 'shift', ...TODAY }]);
    expect(s.find('tip-report-period').exists()).toBe(true);
  });

  it('says the pending payout above and a line per person with what was paid and what is pending', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'due');
    expect([s.due().loading, s.prop('loading')]).toEqual([true, true]);
    await s.result(DUE_OP, DUE);
    expect([s.due().label, s.due().value, s.due().loading]).toEqual(['Pending payout', '€2.60', false]);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Person', 'Paid', 'Pending']);
    expect(s.cells(0)).toEqual(['Ana Gil', '€1.00', '€2.60']);
    expect(s.cells(1)).toEqual(['Bea Gil', '€10.00', '-€3.00']);
    expect(s.prop('loading')).toBe(false);
  });

  it('offers «Pay» only to who is owed something, which opens the payout window of that person', async () => {
    const s = await setup();
    await s.show(BY_PERSON);
    expect(s.prop('actions')).toEqual([]);
    await s.choose('tip-report-by', 'due');
    await s.result(DUE_OP, DUE);
    expect([offeredRowActions(s.wrapper, 'm-ana'), offeredRowActions(s.wrapper, 'm-bea')]).toEqual([['pay'], []]);
    const modal = () => s.wrapper.findComponent(PayoutModal);
    expect(modal().props('open')).toBe(false);
    await pressRowAction(s.wrapper, 'm-ana', 'pay');
    await flush();
    expect(modal().props()).toMatchObject({ open: true, person: { member_id: 'm-ana', member_name: 'Ana Gil', pending: 260 } });
  });

  it('with nobody to pay says «No tips to pay.»', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'due');
    await s.result(DUE_OP, { rows: [], pending: 0 });
    expect(s.find('tip-report-due-empty').text()).toContain('No tips to pay.');
    expect(s.find('tip-report-empty').exists()).toBe(false);
  });

  it('a read that fails is the table’s error, and «Retry» reads it again', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'due');
    s.net.lastStream().push(errorFrame(s.subId(DUE_OP), 'tip.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg tip.boom');
    const streams = s.net.streams.length;
    s.table().vm.$emit('retry');
    await flush();
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });

  it('exports a line per person with what was paid and what is pending, named after today', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'due');
    const exportButton = () => s.find('tip-report-export').element as HTMLIonButtonElement;
    expect(exportButton().disabled).toBe(true);
    await s.result(DUE_OP, DUE);
    await s.find('tip-report-export').trigger('click');
    await flush();
    const [filename, csv] = download.saveCsv.mock.calls[0] as unknown as [string, string];
    expect([filename, csv]).toEqual(['tips-due-2026-11-25.csv', 'Person,Paid,Pending\r\nAna Gil,1.00,2.60\r\nBea Gil,10.00,-3.00\r\n']);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.choose('tip-report-by', 'due');
    await s.result(DUE_OP, DUE);
    expect(s.due().label).toBe('Pendiente de pagar');
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Persona', 'Pagado', 'Pendiente']);
    expect(s.cells(0)).toEqual(['Ana Gil', '1,00 €', '2,60 €']);
    expect(s.prop<Array<{ label: string }>>('actions').map((action) => action.label)).toEqual(['Pagar']);
  });
});

describe('ReportPage: in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup('es');
    await s.show(BY_PERSON);
    expect(s.prop<Array<{ label: string }>>('columns').map((column) => column.label)).toEqual(['Persona', 'Propinas', 'Con tarjeta', 'En efectivo', 'Otras formas', 'Total']);
    expect(s.cells(1)[0]).toBe('Sin asignar');
    const exportButton = s.find('tip-report-export');
    expect(exportButton.text()).toBe('');
    expect([exportButton.attributes('aria-label'), exportButton.attributes('title')]).toEqual(['Exportar', 'Exportar']);
  });
});

describe('ReportPage: the view and the period are in the address', () => {
  const WEEK = { date_from: '2026-11-19', date_to: '2026-11-25' };
  const shownIn = (s: Awaited<ReturnType<typeof setup>>, testid: string) => (s.find(testid).element as HTMLElement & { value?: unknown }).value;

  it('go to the address as they are picked; by person and today leave it clean', async () => {
    const s = await setup();
    await s.choose('tip-report-by', 'shift');
    await s.choose('tip-report-period', 'week');
    expect(s.router.currentRoute.value.query).toEqual({ by: 'shift', period: 'week' });
    await s.choose('tip-report-by', 'person');
    await s.choose('tip-report-period', 'today');
    expect(s.router.currentRoute.value.query).toEqual({});
  });

  it('a reload or a link opens the report on them', async () => {
    const s = await setup('en', MANAGER, '/tip/report?by=shift&period=week');
    expect([shownIn(s, 'tip-report-by'), shownIn(s, 'tip-report-period')]).toEqual(['shift', 'week']);
    expect(s.params(OP)).toEqual([{ by: 'shift', ...WEEK }]);
  });

  it('«To pay» too, and leaving it goes back to the view it came from', async () => {
    const s = await setup('en', MANAGER, '/tip/report?by=shift');
    await s.choose('tip-report-by', 'due');
    expect(s.router.currentRoute.value.query).toEqual({ by: 'due' });
    expect([s.params(DUE_OP), s.params(OP)]).toEqual([[{}], [{ by: 'shift', ...TODAY }]]);
    const again = await setup('en', MANAGER, '/tip/report?by=due');
    expect(again.params(DUE_OP)).toEqual([{}]);
    expect(again.find('tip-report-period').exists()).toBe(false);
  });
});
