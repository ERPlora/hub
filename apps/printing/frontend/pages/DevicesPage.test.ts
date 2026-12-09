// Printing → Devices (PRINTING-F18; WORKBOOK «Pantallas · Dispositivos»): the devices set up to print, live, by
// name — Name (this device marked), Printers, Last seen and Set up by —, and what the device the page runs on
// does. Inside the ERPlora app, whoever sets up the printers sets this device up («Print from this device»); in a
// browser, which reaches no printer, nobody does: the page says why and where to get the app. From either, they edit
// any device and retire it after asking; everybody else reads.
import { DataTable, type DataTableAction, type DataTableColumn } from '@erplora/ui/components';
import { AppPage, toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { forgetHubHome } from '../../../../base/frontend/__tests__/hub-home';
import { embedDownloads } from '../__tests__/app-downloads';
import { EMPLOYEE, errorFrame, flush, MANAGER, type MountOptions, mountPrinting, words } from '../__tests__/mount-printing';
import DeviceModal from '../components/DeviceModal.vue';
import type { DeviceOut } from '../operations/devices';
import type { PrinterOut } from '../operations/printers';
import DevicesPage from './DevicesPage.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
type Win = { __TAURI__?: unknown };
/** The ERPlora app's bridge, which a browser lacks: only through it does a device reach a printer. */
const inTheApp = () => ((window as Win).__TAURI__ = { core: { invoke: vi.fn() } });
afterEach(() => {
  mocks.confirm.mockReset();
  vi.useRealTimers();
  delete (window as Win).__TAURI__;
  forgetHubHome();
});

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */
const LIST = 'printing.device.list';
const PRINTERS = 'printing.printer.list';
const device = (id: string, more: Partial<DeviceOut> = {}): DeviceOut => ({
  id,
  name: 'Counter till',
  printers: [],
  registered_at: '2026-10-15T07:00:00Z',
  registered_by: 'Ana',
  last_seen_at: null,
  this_device: false,
  signed_out: false,
  ...more,
});
const THIS = device('d1', {
  printers: [
    { id: 'p1', name: 'Till', usage: 'receipt', is_active: true },
    { id: 'p2', name: 'Kitchen', usage: 'kitchen', is_active: false },
  ],
  last_seen_at: '2026-10-15T07:57:00Z',
  this_device: true,
});
const OTHER = device('d2', { name: 'Kitchen tablet', printers: [{ id: 'p2', name: 'Kitchen', usage: 'kitchen', is_active: false }] });
const page = (rows: DeviceOut[]) => ({ rows, total: rows.length, limit: 100, offset: 0 });
const PRINTER_ROWS = [
  { id: 'p1', name: 'Till', usage: 'receipt', is_active: true },
  { id: 'p2', name: 'Kitchen', usage: 'kitchen', is_active: false },
] as PrinterOut[];

async function setup(options: MountOptions = {}) {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-10-15T08:00:00Z'));
  const m = await mountPrinting(DevicesPage, { path: '/printing/devices', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T,>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const actions = (row: DeviceOut) =>
    prop<DataTableAction<DeviceOut>[]>('actions')
      .filter((a) => !a.hidden?.(row))
      .map((a) => a.id);
  return { ...m, table, prop, actions };
}

describe('DevicesPage', () => {
  it('is Printing’s page: its tabs and the devices that print', async () => {
    const s = await setup();
    const app = s.wrapper.findComponent(AppPage);
    expect(app.props('title')).toBe('Printing');
    expect((app.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['printers', 'devices', 'jobs', 'settings']);
    expect(s.find('printing-devices-heading').text()).toBe('Devices that print');
    expect(s.params(LIST)).toEqual([{ limit: 100 }]);
  });

  it('on a phone whoever only looks keeps the name, its printers and when it was last seen; who set it up waits under the row', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.result(LIST, page([THIS, OTHER]));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Printers', 'Last seen']);
  });

  it('paints each device’s name, printers, last job asked and who set it up; this device is marked', async () => {
    const s = await setup();
    await s.result(LIST, page([THIS, OTHER]));
    expect(s.prop('rows')).toEqual([THIS, OTHER]);
    const columns = s.prop<DataTableColumn<DeviceOut>[]>('columns');
    expect(columns.map((c) => c.key)).toEqual(['name', 'printers', 'last_seen_at', 'registered_by']);
    const cell = (key: string, row: DeviceOut) => columns.find((c) => c.key === key)!.format!(row[key as keyof DeviceOut], row);
    expect([cell('printers', THIS), cell('last_seen_at', THIS), cell('last_seen_at', OTHER)]).toEqual([
      'Till, Kitchen (inactive)',
      '3\u00a0min ago',
      'Never',
    ]);
    expect(words(s.find('printing-devices-name-d1').element)).toBe('Counter till This device');
    expect(words(s.find('printing-devices-name-d2').element)).toBe('Kitchen tablet');
  });

  it('marks a device whose session the plan’s cap of devices closed and says why it prints nothing', async () => {
    // The bar tablet was signed out when the owner entered on a browser (BASE-F57): it is on, its app open.
    const s = await setup({ locale: 'es' });
    await s.result(LIST, page([THIS, { ...OTHER, name: 'Tableta barra', signed_out: true }]));
    expect(words(s.find('printing-devices-name-d2').element)).toBe('Tableta barra Sesión cerrada');
    expect(words(s.find('printing-devices-name-d1').element)).toBe('Counter till Este dispositivo');
    expect(words(s.find('printing-devices-signed-out-d2').element)).toBe(
      '«Tableta barra» no imprime: perdió la sesión al entrar alguien en otro dispositivo. Tu plan no cubre más dispositivos a la vez: vuelve a entrar en él, o amplía los dispositivos de tu plan.',
    );
    expect(s.wrapper.find('[data-testid="printing-devices-signed-out-d1"]').exists()).toBe(false);
    const en = await setup();
    await en.result(LIST, page([{ ...OTHER, signed_out: true }]));
    expect(words(en.find('printing-devices-name-d2').element)).toBe('Kitchen tablet Session closed');
    expect(words(en.find('printing-devices-signed-out-d2').element)).toBe(
      '“Kitchen tablet” is not printing: it lost its session when someone entered on another device. Your plan covers no more devices at a time: enter on it again, or add devices to your plan.',
    );
  });

  it('says what the device the page runs on prints, or that it prints nothing and who sets it up', async () => {
    inTheApp();
    const s = await setup();
    await s.result(LIST, page([THIS, OTHER]));
    expect(s.find('printing-devices-this').text()).toBe('This device prints for: Till, Kitchen (inactive).');
    const manager = await setup({ session: MANAGER });
    await manager.result(LIST, page([OTHER]));
    expect(manager.find('printing-devices-this').text()).toBe(
      'This device does not print yet: “Print from this device” sets it up with the printers it reaches.',
    );
    const employee = await setup({ session: EMPLOYEE });
    await employee.result(LIST, page([OTHER]));
    expect(employee.find('printing-devices-this').text()).toBe(
      'This device does not print here: someone who manages the printers sets it up from it.',
    );
  });

  it('whoever sets up printers sets this device up (once), edits and retires; the employee reads', async () => {
    inTheApp();
    const s = await setup({ session: MANAGER });
    await s.result(LIST, page([OTHER]));
    expect(s.prop('addable')).toBe(true);
    expect(s.prop<{ add: string }>('labels').add).toBe('Print from this device');
    expect(s.actions(OTHER)).toEqual(['edit', 'retire']);
    await s.result(LIST, page([THIS, OTHER]), {}, 2);
    expect(s.prop('addable')).toBe(false);
    const employee = await setup({ session: EMPLOYEE });
    await employee.result(LIST, page([THIS, OTHER]));
    expect(employee.prop('addable')).toBe(false);
    expect(employee.actions(THIS)).toEqual([]);
    expect(employee.wrapper.findComponent(DeviceModal).exists()).toBe(false);
  });

  it('sets up and edits through the device window, with the active printers of the business', async () => {
    inTheApp();
    const s = await setup();
    await s.result(LIST, page([OTHER]));
    expect(s.params(PRINTERS)).toEqual([{ limit: 100 }]);
    await s.result(PRINTERS, { rows: PRINTER_ROWS, total: 2, limit: 100, offset: 0 });
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(DeviceModal).props()).toMatchObject({ open: true, device: null, printers: [PRINTER_ROWS[0]] });
    s.table().vm.$emit('action', { actionId: 'edit', row: OTHER });
    await flush();
    expect(s.wrapper.findComponent(DeviceModal).props()).toMatchObject({ open: true, device: OTHER });
  });

  it('in a browser, nobody sets it up to print: it says the paper comes out through the device set up, and where to get the app', async () => {
    embedDownloads();
    const browser =
      'From a browser you print through the device set up here: what you ask for comes out of the printer of its role. The ERPlora app is only needed on the device next to the printers: install it there and set it up from the app, in Printing → Devices.';
    const manager = await setup({ session: MANAGER });
    await manager.result(LIST, page([OTHER]));
    expect(manager.prop('addable')).toBe(false);
    expect(manager.find('printing-devices-this').text()).toContain(browser);
    // Nothing is wrong: a browser prints through the device set up, so the note informs, it does not warn.
    expect(manager.find('printing-devices-this').attributes('data-tone')).toBe('info');
    expect(manager.find('printing-devices-download-windows').exists()).toBe(true);
    // From the browser they still edit or retire any device, a browser set up before included.
    expect(manager.actions(OTHER)).toEqual(['edit', 'retire']);
    await manager.result(LIST, page([THIS, OTHER]), {}, 2);
    expect(manager.find('printing-devices-this').text()).toContain(browser);
    expect(manager.actions(THIS)).toEqual(['edit', 'retire']);
    const employee = await setup({ session: EMPLOYEE });
    await employee.result(LIST, page([OTHER]));
    expect(employee.find('printing-devices-this').text()).toContain(browser);
    const es = await setup({ session: MANAGER, locale: 'es' });
    await es.result(LIST, page([OTHER]));
    expect(es.find('printing-devices-this').text()).toContain(
      'Desde el navegador se imprime a través del dispositivo dado de alta: lo que pides sale por la impresora de su función. La app de ERPlora solo hace falta en el dispositivo que está junto a las impresoras: instálala allí y dalo de alta desde la app, en Impresión → Dispositivos.',
    );
  });

  it('inside the app, no download: it would be the app offering itself', async () => {
    inTheApp();
    embedDownloads();
    const s = await setup({ session: MANAGER });
    await s.result(LIST, page([OTHER]));
    expect(s.prop('addable')).toBe(true);
    expect(s.find('printing-devices-download-windows').exists()).toBe(false);
  });

  it('retires a device after asking, and says so; «Back» leaves it', async () => {
    const s = await setup();
    await s.result(LIST, page([THIS, OTHER]));
    mocks.confirm.mockResolvedValueOnce(false);
    s.table().vm.$emit('action', { actionId: 'retire', row: OTHER });
    await flush();
    expect(s.sent()).toEqual([]);
    mocks.confirm.mockResolvedValueOnce(true);
    s.answer(200, OTHER);
    s.table().vm.$emit('action', { actionId: 'retire', row: OTHER });
    await flush();
    expect(mocks.confirm).toHaveBeenLastCalledWith({
      title: 'Retire Kitchen tablet?',
      message: 'It will print nothing more; what it was printing is left “Unknown” for you to check the paper. To print from it again, set it up again from it.',
      confirmLabel: 'Yes, retire',
      cancelLabel: 'Back',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/printing/devices/retire', query: {}, body: { device_id: 'd2' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Device retired: it prints nothing more.');
    mocks.confirm.mockResolvedValueOnce(true);
    s.answer(404, { error: { code: 'printing.device_not_found', message: 'There is no device set up to print with that id.' } });
    s.table().vm.$emit('action', { actionId: 'retire', row: OTHER });
    await flush();
    expect(toastError).toHaveBeenCalledWith('There is no device set up to print with that id.');
  });

  it('shows loading, empty and error, and what blocks the page', async () => {
    const s = await setup();
    expect(s.prop('loading')).toBe(true);
    await s.result(LIST, page([]));
    expect(s.find('printing-devices-empty').exists()).toBe(true);
    expect(words(s.find('printing-devices-empty').element)).toBe(
      'No device prints yet. Set up the one next to the printers from that device.',
    );
    const failing = await setup();
    failing.net.lastStream().push(errorFrame(failing.subId(LIST), 'internal_error'));
    await flush();
    expect(failing.prop('error')).toBe('Could not load the devices.');
    const off = await setup();
    off.net.lastStream().push(errorFrame(off.subId(LIST), 'app_inactive'));
    await flush();
    expect(words(off.find('printing-devices-blocked').element)).toBe('Printing is not active in this business.');
    expect(off.find('printing-devices-this').exists()).toBe(false);
  });
});
