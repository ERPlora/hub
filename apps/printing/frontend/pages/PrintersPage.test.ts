// Printing → Printers (PRINTING-F01, F03–F05, F19; WORKBOOK «Pantallas · Impresoras»): the print
// queue's summary, and the business's printers, live, by name — Name, Role, Connection, Address, Paper,
// Status (with the last error) and Active —, with «Add printer», «Edit», «Test» and «Deactivate»/«Activate»
// by permission. «Test» queues the test page and says so; a refusal is said in the server's words.
import { DataTable, type DataTableAction, type DataTableColumn } from '@erplora/ui/components';
import { AppPage, applySurface, toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, listQueryOf } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { withFirstEntries } from '../../../../base/frontend/__tests__/app-menu';
import {
  EMPLOYEE,
  flush,
  itPaintsTheTabsItsSessionOpens,
  MANAGER,
  type MountOptions,
  mountPrinting,
  words,
} from '../__tests__/mount-printing';
import { printer } from '../__tests__/printers';
import DiscoverPrintersModal from '../components/DiscoverPrintersModal.vue';
import PrinterModal from '../components/PrinterModal.vue';
import SetUpPrinterModal from '../components/SetUpPrinterModal.vue';
import QueueSummary from '../components/QueueSummary.vue';
import type { PrinterOut } from '../operations/printers';
import PrintersPage from './PrintersPage.vue';
import en from '../locale/en.json';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';
import { layOutPhone } from '../../../../frontend/testing/table-box';

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const LIST = 'printing.printer.list';
const TILL = printer('p1');
const KITCHEN = printer('p2', { name: 'Kitchen', usage: 'kitchen', kind: 'bluetooth', address: 'AA:BB:CC:DD:EE:FF', port: null, paper_width: 58, state: 'failing', last_failed_at: '2026-10-14T09:00:00Z', last_error: 'out of paper' });
const OFFICE = printer('p3', { name: 'Office', kind: 'system', address: '', port: null, is_active: false, state: 'inactive' });
const PAGE = { rows: [KITCHEN, OFFICE, TILL], total: 3, limit: 100, offset: 0 };

async function setup(options: MountOptions = {}) {
  const m = await mountPrinting(PrintersPage, { path: '/printing/printers', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T,>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const actions = (row: PrinterOut) =>
    prop<DataTableAction<PrinterOut>[]>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => a.id);
  return { ...m, table, prop, actions };
}

describe('PrintersPage', () => {
  it('is Printing’s page: its tabs, the queue’s summary and the printers', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Printing');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['printers', 'devices', 'jobs', 'settings']);
    expect(s.wrapper.findComponent(QueueSummary).exists()).toBe(true);
    expect(s.find('printing-printers-heading').text()).toBe('Printers');
    expect(s.find('printing-printers-app-note').exists()).toBe(true);
    expect(s.params(LIST)).toEqual([{ limit: 100 }]);
  });

  it('on a phone whoever only looks keeps the name, the status and whether it is active; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup({ session: { ...EMPLOYEE, permissions: ['printing.view_settings'] } });
    await s.result(LIST, PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Status', 'Active']);
  });

  it('paints each printer’s role, connection, address, paper, status and last error', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    expect(s.prop('rows')).toEqual(PAGE.rows);
    const columns = s.prop<DataTableColumn<PrinterOut>[]>('columns');
    expect(columns.map((c) => c.key)).toEqual(['name', 'usage', 'kind', 'address', 'paper_width', 'state', 'is_active']);
    const cell = (key: string, row: PrinterOut) => columns.find((c) => c.key === key)!.format!(row[key as keyof PrinterOut], row);
    expect([cell('usage', KITCHEN), cell('kind', KITCHEN), cell('address', KITCHEN), cell('paper_width', KITCHEN)]).toEqual([
      'Kitchen',
      'Bluetooth',
      'AA:BB:CC:DD:EE:FF',
      '58 mm',
    ]);
    expect([cell('address', TILL), cell('paper_width', OFFICE), cell('is_active', OFFICE)]).toEqual(['192.168.1.50:9100', 'A4', 'No']);
    expect(words(s.find('printing-printers-state-p2').element)).toBe('With errors Last error: out of paper');
    expect(words(s.find('printing-printers-state-p1').element)).toBe('Ready');
  });

  it('says what a device’s error code means, not the code', async () => {
    const s = await setup();
    const switchedOff = printer('p4', { state: 'failing', last_failed_at: '2026-10-14T09:00:00Z', last_error: 'printer_unreachable' });
    await s.result(LIST, { ...PAGE, rows: [switchedOff], total: 1 });
    expect(words(s.find('printing-printers-state-p4').element)).toBe(
      `With errors Last error: ${en.printing.deviceErrors.unreachable}`,
    );
  });

  it('the owner and the manager add, edit, test and deactivate; the employee only tests', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    expect(s.prop('addable')).toBe(true);
    expect(s.actions(TILL)).toEqual(['edit', 'test', 'testDrawer', 'toggle']);
    expect(s.actions(OFFICE)).toEqual(['edit', 'toggle']);
    const manager = await setup({ session: MANAGER });
    await manager.result(LIST, PAGE);
    expect(manager.actions(TILL)).toEqual(['edit', 'test', 'testDrawer', 'toggle']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.result(LIST, PAGE);
    expect(employee.prop('addable')).toBe(false);
    expect(employee.actions(TILL)).toEqual(['test', 'testDrawer']);
  });

  it('the drawer is tested on an active receipt-style printer only: never the computer’s, nor an inactive one', async () => {
    const s = await setup();
    const shelved = printer('p5', { name: 'Shelved', is_active: false, state: 'inactive' });
    const computer = printer('p6', { name: 'Computer', kind: 'system', address: '', port: null });
    await s.result(LIST, { rows: [shelved, computer], total: 2, limit: 100, offset: 0 });
    expect(s.actions(shelved)).toEqual(['edit', 'toggle']);
    expect(s.actions(computer)).toEqual(['edit', 'test', 'toggle']);
  });

  it('«Test» queues the test page and says so; a refusal is said', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    s.answer(201, { id: 'j1', kind: 'test_page' });
    s.table().vm.$emit('action', { actionId: 'test', row: TILL });
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/printing/printers/test', query: {}, body: { printer_id: 'p1' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Test page sent to the queue of Till.');
    s.answer(409, { error: { code: 'printing.printer_inactive', message: 'That printer is inactive: activate it to test it.' } });
    s.table().vm.$emit('action', { actionId: 'test', row: TILL });
    await flush();
    expect(toastError).toHaveBeenCalledWith('That printer is inactive: activate it to test it.');
  });

  it('«Test the drawer» is its icon alone, queues the drawer test and says so; a refusal is said in the server’s words', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    const drawer = s.prop<DataTableAction<PrinterOut>[]>('actions').find((a) => a.id === 'testDrawer')!;
    expect([drawer.label, drawer.icon, drawer.showLabel]).toEqual(['Test the drawer', 'material-symbols:point-of-sale', undefined]);
    s.answer(201, { id: 'j9', kind: 'drawer', waits_for_device: false, encoding_probe: null });
    s.table().vm.$emit('action', { actionId: 'testDrawer', row: TILL });
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/printing/printers/test_drawer', query: {}, body: { printer_id: 'p1' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Drawer test sent to the queue of Till.');
    s.answer(409, { error: { code: 'printing.printer_inactive', message: 'That printer is inactive: activate it to test it.' } });
    s.table().vm.$emit('action', { actionId: 'testDrawer', row: TILL });
    await flush();
    expect(toastError).toHaveBeenCalledWith('That printer is inactive: activate it to test it.');
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    s.table().vm.$emit('action', { actionId: 'testDrawer', row: TILL });
    await flush();
    expect(toastError).toHaveBeenLastCalledWith('Could not test the drawer.');
  });

  it('«Test the drawer» spins on its row while it is sent, and is not sent twice meanwhile', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    let release: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => (release = resolve)));
    s.table().vm.$emit('action', { actionId: 'testDrawer', row: TILL });
    await flush();
    const drawer = () => s.prop<DataTableAction<PrinterOut>[]>('actions').find((a) => a.id === 'testDrawer')!;
    expect([drawer().loading?.(TILL), drawer().loading?.(KITCHEN)]).toEqual([true, false]);
    s.table().vm.$emit('action', { actionId: 'testDrawer', row: TILL });
    await flush();
    release(Response.json({ id: 'j9', kind: 'drawer', waits_for_device: false, encoding_probe: null }, { status: 201 }));
    await flush();
    expect(s.sent()).toHaveLength(1);
    expect(drawer().loading?.(TILL)).toBe(false);
  });

  it('deactivates and activates a printer and says so', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    s.answer(200, { ...TILL, is_active: false });
    s.table().vm.$emit('action', { actionId: 'toggle', row: TILL });
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/printing/printers/update', query: {}, body: { printer_id: 'p1', is_active: false } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Printer deactivated');
  });

  it('adds and edits through the printer window', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(PrinterModal).props()).toMatchObject({ open: true, printer: null });
    s.table().vm.$emit('action', { actionId: 'edit', row: KITCHEN });
    await flush();
    expect(s.wrapper.findComponent(PrinterModal).props()).toMatchObject({ open: true, printer: KITCHEN });
  });
});

describe('PrintersPage: search printers (PRINTING-F02)', () => {
  const FOUND = { name: 'MTP-II', kind: 'bluetooth', address: 'AA:BB:CC:DD:EE:FF', port: null, paper_width: 58 } as const;

  it('whoever sets printers up searches; the employee does not', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    const discover = s.find('printing-printers-discover');
    // The search icon alone: «Search printers» is its name and its tooltip.
    expect([discover.text(), accessibleName(discover.element), discover.attributes('title')]).toEqual(['', 'Search printers', 'Search printers']);
    expect(s.wrapper.findComponent(DiscoverPrintersModal).exists()).toBe(true);
    const manager = await setup({ session: MANAGER });
    expect(manager.find('printing-printers-discover').exists()).toBe(true);
    const employee = await setup({ session: EMPLOYEE });
    expect(employee.find('printing-printers-discover').exists()).toBe(false);
    expect(employee.wrapper.findComponent(DiscoverPrintersModal).exists()).toBe(false);
  });

  it('searches knowing the printers already added, and a printer found opens «New printer» filled in', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    await s.find('printing-printers-discover').trigger('click');
    const discover = () => s.wrapper.findComponent(DiscoverPrintersModal);
    expect(discover().props()).toMatchObject({ open: true, known: [KITCHEN.target, OFFICE.target, TILL.target] });
    discover().vm.$emit('add', FOUND);
    await flush();
    expect(discover().props('open')).toBe(false);
    expect(s.wrapper.findComponent(PrinterModal).props()).toMatchObject({ open: true, printer: null, draft: FOUND });
  });

  it('«Add by its address» opens an empty «New printer»', async () => {
    const s = await setup();
    await s.result(LIST, PAGE);
    await s.find('printing-printers-discover').trigger('click');
    s.wrapper.findComponent(DiscoverPrintersModal).vm.$emit('manual');
    await flush();
    expect(s.wrapper.findComponent(DiscoverPrintersModal).props('open')).toBe(false);
    expect(s.wrapper.findComponent(PrinterModal).props()).toMatchObject({ open: true, printer: null, draft: null });
  });
});

describe('PrintersPage: set up my network printer (PRINTING-F25)', () => {
  const BRANDS = [{ id: 'iggual', name: 'Iggual' }];
  const SET_UP = { name: 'Iggual (192.168.100.174)', kind: 'network', address: '192.168.100.174', port: 9100, paper_width: 80 } as const;

  /** The printers page with «Set up my network printer» chosen in the search. */
  async function setUpOpen() {
    const s = await setup();
    await s.result(LIST, PAGE);
    await s.find('printing-printers-discover').trigger('click');
    s.wrapper.findComponent(DiscoverPrintersModal).vm.$emit('setUp', BRANDS);
    await flush();
    return s;
  }

  it('«Set up my network printer» in the search opens its window with the brands and the printers already added', async () => {
    const s = await setUpOpen();
    expect(s.wrapper.findComponent(DiscoverPrintersModal).props('open')).toBe(false);
    expect(s.wrapper.findComponent(SetUpPrinterModal).props()).toMatchObject({
      open: true,
      brands: BRANDS,
      known: [KITCHEN.target, OFFICE.target, TILL.target],
    });
  });

  it('a printer set up opens «New printer» filled in at its new address, and says so', async () => {
    const s = await setUpOpen();
    s.wrapper.findComponent(SetUpPrinterModal).vm.$emit('ready', SET_UP);
    await flush();
    expect(s.wrapper.findComponent(SetUpPrinterModal).props('open')).toBe(false);
    expect(s.wrapper.findComponent(PrinterModal).props()).toMatchObject({ open: true, printer: null, draft: SET_UP });
    expect(toastSuccess).toHaveBeenCalledWith('Printer ready at 192.168.100.174: give it its role and save it.');
  });

  it('the employee, who cannot change printers, has no such window', async () => {
    const employee = await setup({ session: EMPLOYEE });
    expect(employee.wrapper.findComponent(SetUpPrinterModal).exists()).toBe(false);
  });
});

describe('PrintersPage by the clock', () => {
  afterEach(() => vi.useRealTimers());

  it('a printer whose oldest job has waited over a minute turns «Waiting» by itself', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-10-15T08:00:00Z'));
    const s = await setup();
    await s.result(LIST, { rows: [{ ...TILL, pending: 1, oldest_pending_at: '2026-10-15T07:59:30Z' }], total: 1, limit: 100, offset: 0 });
    expect(words(s.find('printing-printers-state-p1').element)).toBe('Ready');
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(words(s.find('printing-printers-state-p1').element)).toBe('Waiting');
  });
});

describe('PrintersPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('the note says what is true where it is read', () => {
  afterEach(() => applySurface('web'));

  it('a browser is told it cannot reach printers; inside the app nobody is told about a browser', async () => {
    const web = await setup();
    expect(web.find('printing-printers-app-note').text()).toBe(en.printing.printers.appNote);
    for (const surface of ['desktop', 'mobile'] as const) {
      applySurface(surface);
      const app = await setup();
      expect(app.find('printing-printers-app-note').text()).toBe(en.printing.printers.appNoteInApp);
    }
    // The account the app opens in the system browser is a browser: it cannot reach printers either.
    applySurface('account');
    expect((await setup()).find('printing-printers-app-note').text()).toBe(en.printing.printers.appNote);
  });
});

describe('PrintersPage: its tab bar', () => {
  itPaintsTheTabsItsSessionOpens(() => setup({ session: withFirstEntries(MANAGER, 1) }), [['printers', 'Printers']]);
});

describe('PrintersPage: the query of the list', () => {
  it('hands its table the printers, by name as it lists them, for «Download» and «Analyze»', async () => {
    const s = await setup();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'printing.printer.list', params: {} });
  });
});

describe('PrintersPage: what a download writes', () => {
  it('each printer’s role, connection and status in words', async () => {
    const s = await setup();
    const texts = (key: string) =>
      Object.fromEntries((s.prop<DataTableColumn<PrinterOut>[]>('columns').find((c) => c.key === key)?.exportOptions ?? []).map((o) => [o.value, o.label]));
    expect(texts('usage')).toEqual({ receipt: 'Receipt', kitchen: 'Kitchen', bar: 'Bar', label: 'Label' });
    expect(texts('kind')).toEqual({ network: 'Network', usb: 'USB', bluetooth: 'Bluetooth', system: 'System printer (A4)' });
    expect(texts('state')).toEqual({ ready: 'Ready', waiting: 'Waiting', failing: 'With errors', inactive: 'Inactive' });
  });
});
