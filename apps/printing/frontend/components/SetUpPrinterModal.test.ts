// «Set up my network printer» (PRINTING-F25): on opening, it asks the app which printers of the brand
// answer — a new one at its factory address too —, each with its address, whether it takes it from the
// router and «Set up» (or «Add» when it already does, «Already added» when the business has it there).
// Setting one up waits for the printer to come back and hands the draft of «New printer» to the page. Every
// refusal of the device is said in words, and «Search again» is always there. A WiFi printer (PRINTING-F27) is
// not searched for: the window asks for the business's WiFi, tells each step while the app gives it to the
// printer, and hands the printer over the same way.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { click, flush, ionValue, mountPrinting, words } from '../__tests__/mount-printing';
import type { SetupBrand } from '../lib/setup';
import SetUpPrinterModal from './SetUpPrinterModal.vue';

type Win = { __TAURI__?: unknown };
type Answers = Record<string, (args?: Record<string, unknown>) => Promise<unknown>>;
type Field = Element & { value?: unknown; label?: unknown; type?: unknown; disabled?: boolean };

const IGGUAL = { id: 'iggual', name: 'Iggual' };
const IGGUAL_WIFI = { id: 'iggual_wifi', name: 'Iggual WiFi' };
const FACTORY = { mac: '00:52:2C:AA:32:C5', ip: '192.168.1.100', automatic: false };
const AUTOMATIC = { mac: '00:52:2C:00:00:01', ip: '192.168.100.20', automatic: true };
const SET_UP = { id: 'network:192.168.100.174:9100', name: 'Iggual (192.168.100.174)', type: 'network', status: 'ready', paper_width: 80 };
const ON_WIFI = { id: 'network:192.168.100.175:9100', name: 'Iggual WiFi (192.168.100.175)', type: 'network', status: 'ready', paper_width: 80 };

class FakeChannel {
  onmessage: (message: unknown) => void = () => {};
}

function inApp(answers: Answers) {
  const invoke = vi.fn((command: string, args?: Record<string, unknown>) => answers[command]?.(args) ?? Promise.reject(`no ${command}`));
  (window as Win).__TAURI__ = { core: { invoke, Channel: FakeChannel } };
  return invoke;
}

async function setup(locale: 'en' | 'es' = 'en', known: string[] = [], brands: SetupBrand[] = [IGGUAL]) {
  const m = await mountPrinting(SetUpPrinterModal, { locale, props: { open: true, brands, known } });
  await flush();
  return m;
}

/** The window open on «Iggual WiFi», with the password typed when there is one. */
async function onWifi(options: { locale?: 'en' | 'es'; known?: string[]; password?: string } = {}) {
  const s = await setup(options.locale, options.known, [IGGUAL_WIFI]);
  if (options.password) await ionValue(s.inDoc('printing-setup-password'), options.password, 'ionInput');
  return s;
}

const field = (s: Awaited<ReturnType<typeof setup>>, testid: string) => s.inDoc(testid) as Field | null;

const rowsOf = (root: Element | null | undefined) =>
  [...(root?.querySelectorAll('[data-testid="printing-setup-row"]') ?? [])].map((row) =>
    [row.querySelector('h3'), row.querySelector('p'), row.querySelector('ion-button, ion-note')].map((el) => el?.textContent?.trim()),
  );

afterEach(() => delete (window as Win).__TAURI__);

describe('SetUpPrinterModal', () => {
  it('lists the printers of the brand that answered, in the person’s language', async () => {
    const invoke = inApp({ erplora_find_printers_to_set_up: async () => [FACTORY, AUTOMATIC] });
    const s = await setup('es', ['network:192.168.100.20:9100']);
    expect(s.inDoc('printing-setup')?.getAttribute('aria-label')).toBe('Configurar mi impresora de red');
    const brand = s.inDoc('printing-setup-brand') as (Element & { value?: unknown; label?: unknown }) | null;
    expect([brand?.label, brand?.value]).toEqual(['Marca', 'iggual']);
    expect(rowsOf(s.inDoc('printing-setup'))).toEqual([
      ['Iggual · 192.168.1.100', 'Dirección fija · MAC 00:52:2C:AA:32:C5', 'Configurar'],
      ['Iggual · 192.168.100.20', 'Dirección automática · MAC 00:52:2C:00:00:01', 'Ya añadida'],
    ]);
    expect(invoke).toHaveBeenCalledWith('erplora_find_printers_to_set_up', { brand: 'iggual' });
  });

  it('a printer that already takes its address from the router is added as it is', async () => {
    inApp({
      erplora_find_printers_to_set_up: async () => [AUTOMATIC],
      erplora_set_up_network_printer: async () => ({ ...SET_UP, id: 'network:192.168.100.20:9100', name: 'Iggual (192.168.100.20)' }),
    });
    const s = await setup();
    expect(rowsOf(s.inDoc('printing-setup'))).toEqual([['Iggual · 192.168.100.20', 'Automatic address · MAC 00:52:2C:00:00:01', 'Add']]);
    await click(s.inDoc('printing-setup-row-0-setup'));
    await flush();
    expect(s.wrapper.emitted('ready')?.[0]?.[0]).toMatchObject({ address: '192.168.100.20', port: 9100 });
  });

  it('«Set up» waits for the printer, without closing, and hands over the draft of «New printer» at its new address', async () => {
    let comeBack: (value: unknown) => void = () => {};
    const invoke = inApp({
      erplora_find_printers_to_set_up: async () => [FACTORY],
      erplora_set_up_network_printer: () => new Promise((resolve) => (comeBack = resolve)),
    });
    const s = await setup();
    await click(s.inDoc('printing-setup-row-0-setup'));
    expect(s.find('printing-setup-working').text()).toBe('Switching the printer to automatic… it takes a few seconds.');
    expect((s.inDoc('printing-setup-submit') as (Element & { disabled?: boolean }) | null)?.disabled).toBe(true);
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_network_printer', { brand: 'iggual', mac: FACTORY.mac });
    await click(s.inDoc('printing-setup-cancel'));
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    comeBack(SET_UP);
    await flush();
    expect(s.wrapper.emitted('ready')).toEqual([
      [{ name: 'Iggual (192.168.100.174)', kind: 'network', address: '192.168.100.174', port: 9100, paper_width: 80 }],
    ]);
  });

  it('one the business already has at its new address is said so instead of opening «New printer» again', async () => {
    inApp({ erplora_find_printers_to_set_up: async () => [FACTORY], erplora_set_up_network_printer: async () => SET_UP });
    const s = await setup('en', ['network:192.168.100.174:9100']);
    await click(s.inDoc('printing-setup-row-0-setup'));
    await flush();
    expect(s.find('printing-setup-already').text()).toBe('The printer is ready: the business already had it at 192.168.100.174.');
    expect(s.wrapper.emitted('ready')).toBeUndefined();
  });

  it('a printer that did not come back points to its settings sheet and its manual; another failure is said in words', async () => {
    inApp({ erplora_find_printers_to_set_up: async () => [FACTORY], erplora_set_up_network_printer: () => Promise.reject('printer_unreachable') });
    const s = await setup('es');
    await click(s.inDoc('printing-setup-row-0-setup'));
    await flush();
    expect(s.find('printing-setup-unreachable').text()).toBe(
      'La impresora no ha vuelto con su dirección nueva. Imprime su hoja de configuración con el botón de la impresora y sigue su manual para ponerla en automático.',
    );
    inApp({ erplora_find_printers_to_set_up: async () => [FACTORY], erplora_set_up_network_printer: () => Promise.reject('io_error') });
    const failed = await setup();
    await click(failed.inDoc('printing-setup-row-0-setup'));
    await flush();
    expect(failed.find('printing-setup-set-up-failed').text()).toBe('This device could not talk to the printer.');
    expect(failed.inDoc('printing-setup')?.textContent).not.toContain('io_error');
  });

  it('says why the search found nothing, never the device’s code, and searches again on «Search again»', async () => {
    const invoke = inApp({ erplora_find_printers_to_set_up: async () => [] });
    const s = await setup();
    expect(s.find('printing-setup-empty').text()).toContain('No Iggual printer answered.');
    await click(s.inDoc('printing-setup-submit'));
    expect(invoke).toHaveBeenCalledTimes(2);
    for (const [why, testid, said] of [
      ['local_network_permission_denied', 'printing-setup-denied', 'La app no tiene permiso para buscar en la red local: dáselo en los ajustes del dispositivo y vuelve a buscar.'],
      ['not_the_linked_hub', 'printing-setup-unlinked', 'Esta app no está vinculada a este negocio: ábrelo desde la app para buscar sus impresoras.'],
      ['io_error', 'printing-setup-failed', 'No se pudo buscar impresoras.'],
    ]) {
      inApp({ erplora_find_printers_to_set_up: () => Promise.reject(why) });
      const refused = await setup('es');
      expect(words(refused.find(testid).element), why).toBe(said);
      expect(refused.inDoc('printing-setup')?.textContent).not.toContain(why);
    }
  });

  it('shows that it is searching while the device looks', async () => {
    inApp({ erplora_find_printers_to_set_up: () => new Promise(() => {}) });
    const s = await setup('es');
    expect(s.find('printing-setup-searching').text()).toBe('Buscando impresoras Iggual…');
  });
});

describe('SetUpPrinterModal with a WiFi printer', () => {
  it('«Iggual WiFi» asks for the business’s WiFi instead of searching, with the device’s network filled in', async () => {
    const invoke = inApp({ erplora_find_printers_to_set_up: async () => [FACTORY], erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }) });
    const s = await setup('es', [], [IGGUAL, IGGUAL_WIFI]);
    await ionValue(s.inDoc('printing-setup-brand'), 'iggual_wifi');
    expect(invoke.mock.calls.filter(([command]) => command === 'erplora_find_printers_to_set_up')).toEqual([['erplora_find_printers_to_set_up', { brand: 'iggual' }]]);
    expect(rowsOf(s.inDoc('printing-setup'))).toEqual([]);
    expect([field(s, 'printing-setup-ssid')?.label, field(s, 'printing-setup-ssid')?.value]).toEqual(['Red WiFi', 'Bar Pepe']);
    const password = field(s, 'printing-setup-password');
    expect([password?.label, password?.type, password?.value ?? '']).toEqual(['Clave de la WiFi', 'password', '']);
    expect((password as (Field & { autocomplete?: string }) | null)?.autocomplete).toBe('off');
    const toggle = password?.querySelector('ion-input-password-toggle');
    expect([toggle?.getAttribute('show-label'), toggle?.getAttribute('hide-label')]).toEqual(['Mostrar la clave', 'Ocultar la clave']);
    expect([s.inDoc('printing-setup-submit')?.textContent?.trim(), s.inDoc('printing-setup-cancel')?.textContent?.trim()]).toEqual(['Configurar', 'Cancelar']);
  });

  it('«Set up» marks the network and its password while they are missing', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: null }) });
    const s = await onWifi();
    const marked = () => markedOnPress(s.inDoc('printing-setup-submit'));
    expect(field(s, 'printing-setup-ssid')?.value).toBe('');
    expect(await marked()).toEqual(['ssid', 'password']);
    await ionValue(s.inDoc('printing-setup-ssid'), 'Bar Pepe', 'ionInput');
    expect(await marked()).toEqual(['password']);
    await ionValue(s.inDoc('printing-setup-password'), 'clave 1', 'ionInput');
    await ionValue(s.inDoc('printing-setup-ssid'), '', 'ionInput');
    expect(await marked()).toEqual(['ssid']);
  });

  it('tells each step while the app works, without closing, and hands over the draft of «New printer»', async () => {
    let steps = new FakeChannel();
    let comeBack: (value: unknown) => void = () => {};
    const invoke = inApp({
      erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }),
      erplora_set_up_wifi_printer: (args) => {
        steps = args?.onStep as FakeChannel;
        return new Promise((resolve) => (comeBack = resolve));
      },
    });
    const s = await onWifi({ password: 'clave 1' });
    await click(s.inDoc('printing-setup-submit'));
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_wifi_printer', { brand: 'iggual_wifi', ssid: 'Bar Pepe', password: 'clave 1', onStep: steps });
    expect(s.find('printing-setup-working').text()).toBe('Connecting to the printer…');
    expect(s.find('printing-setup-working').attributes('role')).toBe('status');
    const disabled = ['printing-setup-ssid', 'printing-setup-password', 'printing-setup-details', 'printing-setup-submit'].map((id) => field(s, id)?.disabled);
    expect(disabled).toEqual([true, true, true, true]);
    steps.onmessage('searching');
    await flush();
    expect(s.find('printing-setup-working').text()).toBe("Waiting for the printer on the business's WiFi…");
    await click(s.inDoc('printing-setup-cancel'));
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    comeBack(ON_WIFI);
    await flush();
    expect(s.wrapper.emitted('ready')).toEqual([
      [{ name: 'Iggual WiFi (192.168.100.175)', kind: 'network', address: '192.168.100.175', port: 9100, paper_width: 80 }],
    ]);
  });

  it('one the business already has at its new address is said so instead of opening «New printer» again', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_set_up_wifi_printer: async () => ON_WIFI });
    const s = await onWifi({ known: ['network:192.168.100.175:9100'], password: 'clave 1' });
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    expect(s.find('printing-setup-already').text()).toBe('The printer is ready: the business already had it at 192.168.100.175.');
    expect(s.wrapper.emitted('ready')).toBeUndefined();
  });

  it('a printer the tablet could not reach says how to make it give out its network, and «Set up» tries again', async () => {
    const invoke = inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_set_up_wifi_printer: () => Promise.reject('printer_network_unavailable') });
    const s = await onWifi({ locale: 'es', password: 'clave 1' });
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    const notice = s.find('printing-setup-network-unavailable');
    expect(notice.find('.heading').text()).toBe('La tableta no se ha podido conectar a la impresora.');
    expect(notice.find('.body').text()).toMatch(/^Acepta la conexión que pide Android\. Si no encuentra la impresora, haz que emita su red:/);
    expect(notice.findAll('.body .ep-prose > ol > li')).toHaveLength(5);
    expect(notice.element.nextElementSibling).toBe(s.inDoc('printing-setup-details'));
    expect([field(s, 'printing-setup-password')?.value, field(s, 'printing-setup-submit')?.disabled]).toEqual(['clave 1', false]);
    await click(s.inDoc('printing-setup-submit'));
    expect(invoke.mock.calls.filter(([command]) => command === 'erplora_set_up_wifi_printer')).toHaveLength(2);
  });

  it('a printer that did not show up on the business’s WiFi, and every other refusal, is said in words', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_set_up_wifi_printer: () => Promise.reject('printer_unreachable') });
    const s = await onWifi({ password: 'clave 1' });
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    const notice = s.find('printing-setup-unreachable');
    expect(notice.find('.heading').text()).toBe("The printer did not show up on the business's WiFi.");
    expect(notice.find('.body').text()).toBe(
      'Check the password and that the network is not WPA3 only, and tap “Set up” again. The printer may no longer give out its network: if the tablet does not find it, repeat the button steps.',
    );
    expect(notice.find('ol').exists()).toBe(false);
    for (const [why, testid, said] of [
      ['printer_settings_not_saved', 'printing-setup-set-up-failed', 'Este dispositivo no ha podido hablar con la impresora.'],
      ['local_network_permission_denied', 'printing-setup-denied', 'La app no tiene permiso para buscar en la red local: dáselo en los ajustes del dispositivo y vuelve a buscar.'],
      ['not_the_linked_hub', 'printing-setup-unlinked', 'Esta app no está vinculada a este negocio: ábrelo desde la app para buscar sus impresoras.'],
      ['io_error', 'printing-setup-set-up-failed', 'Este dispositivo no ha podido hablar con la impresora.'],
      ['invalid_payload', 'printing-setup-set-up-failed', 'Este dispositivo no ha podido hablar con la impresora.'],
      [
        'printer_not_supported',
        'printing-setup-not-supported',
        'Esta impresora no es de las que la app sabe configurar. Ponle la WiFi con el programa de su fabricante y después búscala con «Buscar impresoras».',
      ],
    ]) {
      inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_set_up_wifi_printer: () => Promise.reject(why) });
      const refused = await onWifi({ locale: 'es', password: 'clave 1' });
      await click(refused.inDoc('printing-setup-submit'));
      await flush();
      expect(words(refused.find(testid).element), why).toBe(said);
      expect(refused.inDoc('printing-setup')?.textContent).not.toContain(why);
    }
  });

  it('forgets the password for the next opening and when another brand is chosen', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_find_printers_to_set_up: async () => [] });
    const s = await onWifi({ password: 'clave 1' });
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(field(s, 'printing-setup-password')?.value ?? '').toBe('');
    await s.wrapper.setProps({ brands: [IGGUAL_WIFI, IGGUAL] });
    await ionValue(s.inDoc('printing-setup-password'), 'clave 1', 'ionInput');
    await ionValue(s.inDoc('printing-setup-brand'), 'iggual');
    await ionValue(s.inDoc('printing-setup-brand'), 'iggual_wifi');
    expect(field(s, 'printing-setup-password')?.value ?? '').toBe('');
  });
});

describe('SetUpPrinterModal with a WiFi printer’s own details', () => {
  /** The window after the app could not reach the printer once; `then` answers the tries after it. */
  async function unreached(then: (args?: Record<string, unknown>) => Promise<unknown> = () => new Promise(() => {})) {
    let tries = 0;
    const invoke = inApp({
      erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }),
      erplora_set_up_wifi_printer: (args) => (++tries === 1 ? Promise.reject('printer_network_unavailable') : then(args)),
    });
    const s = await onWifi({ locale: 'es', password: 'clave 1' });
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    const asked = () => invoke.mock.calls.filter(([command]) => command === 'erplora_set_up_wifi_printer').map(([, args]) => args);
    return { ...s, asked };
  }

  it('a WiFi brand offers them from the start, closed, and they open as they come from the factory', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }) });
    const s = await onWifi({ locale: 'es' });
    expect(words(s.find('printing-setup-details').element)).toBe('Poner los datos de mi impresora');
    expect(field(s, 'printing-setup-printer-ssid')).toBeNull();
    await click(s.inDoc('printing-setup-details'));
    expect([field(s, 'printing-setup-printer-ssid')?.value, field(s, 'printing-setup-printer-password')?.value, field(s, 'printing-setup-printer-address')?.value]).toEqual([
      'Printer',
      '',
      '10.10.100.254',
    ]);
    expect(s.inDoc('printing-setup-details')).toBeNull();
  });

  it('a cable brand, searched for, does not offer them', async () => {
    inApp({ erplora_find_printers_to_set_up: async () => [FACTORY] });
    const s = await setup('es');
    expect(rowsOf(s.inDoc('printing-setup'))).toHaveLength(1);
    expect(s.inDoc('printing-setup-details')).toBeNull();
  });

  it('the next «Set up» gives the app only what the person changed of them, and nothing when nothing changed', async () => {
    const s = await unreached();
    await click(s.inDoc('printing-setup-details'));
    await click(s.inDoc('printing-setup-submit'));
    await ionValue(s.inDoc('printing-setup-printer-address'), '192.168.4.1', 'ionInput');
    expect(field(s, 'printing-setup-printer-address')?.disabled).toBe(true);
    expect(s.asked()[1]).not.toHaveProperty('printer');
  });

  it('what the person changed goes to the app with the business’s WiFi', async () => {
    const s = await unreached();
    await click(s.inDoc('printing-setup-details'));
    await ionValue(s.inDoc('printing-setup-printer-ssid'), 'HF-A11', 'ionInput');
    await ionValue(s.inDoc('printing-setup-printer-password'), 'clave 2', 'ionInput');
    await click(s.inDoc('printing-setup-submit'));
    expect(s.asked()[1]).toMatchObject({ brand: 'iggual_wifi', ssid: 'Bar Pepe', password: 'clave 1', printer: { ssid: 'HF-A11', password: 'clave 2' } });
  });

  it('forgets the printer’s details and key for the next opening and when another brand is chosen', async () => {
    const s = await unreached();
    await click(s.inDoc('printing-setup-details'));
    await ionValue(s.inDoc('printing-setup-printer-password'), 'clave 2', 'ionInput');
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await flush();
    expect(field(s, 'printing-setup-printer-password')).toBeNull();
    // Closed again: only the offer to open them is left.
    expect(s.inDoc('printing-setup-details')).not.toBeNull();
  });
});

describe('SetUpPrinterModal with each brand the app sends', () => {
  const XPRINTER = { id: 'xprinter', name: 'Xprinter' };
  const EPSON = { id: 'epson_wifi', name: 'Epson WiFi', wifi: true, needs_printer_password: true };
  const ON_EPSON = { id: 'network:192.168.100.176:9100', name: 'Epson WiFi (192.168.100.176)', type: 'network', status: 'ready', paper_width: 80, mac: null };
  const EPSON_NETWORK = 'Acepta la conexión que pide Android. Si no encuentra la impresora, enciéndela sin cable de red para que emita su red.';

  /** The window open on «Epson WiFi», with the business's WiFi password typed and the printer's when there is one. */
  async function onEpson(answers: Answers, printerKey = '') {
    const invoke = inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), ...answers });
    const s = await setup('es', [], [EPSON]);
    await ionValue(s.inDoc('printing-setup-password'), 'clave 1', 'ionInput');
    if (printerKey) await ionValue(s.inDoc('printing-setup-printer-key'), printerKey, 'ionInput');
    return { ...s, invoke };
  }

  it('Xprinter is plugged into the router: its printers are searched for and set up as the other cable brands', async () => {
    const invoke = inApp({
      erplora_find_printers_to_set_up: async () => [FACTORY],
      erplora_set_up_network_printer: async () => ({ ...SET_UP, name: 'Xprinter (192.168.100.174)' }),
    });
    const s = await setup('es', [], [XPRINTER]);
    expect(field(s, 'printing-setup-ssid')).toBeNull();
    expect(rowsOf(s.inDoc('printing-setup'))).toEqual([['Xprinter · 192.168.1.100', 'Dirección fija · MAC 00:52:2C:AA:32:C5', 'Configurar']]);
    await click(s.inDoc('printing-setup-row-0-setup'));
    await flush();
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_network_printer', { brand: 'xprinter', mac: FACTORY.mac });
    expect(s.wrapper.emitted('ready')?.[0]?.[0]).toMatchObject({ name: 'Xprinter (192.168.100.174)', address: '192.168.100.174' });
  });

  it('a brand the app marks as WiFi asks for the business’s WiFi, with the help for every brand', async () => {
    inApp({ erplora_current_wifi: async () => ({ ssid: 'Bar Pepe' }), erplora_set_up_wifi_printer: () => Promise.reject('printer_network_unavailable') });
    const s = await setup('en', [], [{ id: 'another_wifi', name: 'Another WiFi', wifi: true }]);
    expect([field(s, 'printing-setup-ssid')?.value, field(s, 'printing-setup-printer-key')]).toEqual(['Bar Pepe', null]);
    await ionValue(s.inDoc('printing-setup-password'), 'clave 1', 'ionInput');
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    expect(s.find('printing-setup-network-unavailable').findAll('ol > li')).toHaveLength(5);
  });

  it('Epson WiFi asks for the printer’s password from the start, and offers its other details: «Set up» waits for it, and the next opening starts without it', async () => {
    const { invoke, ...s } = await onEpson({ erplora_set_up_wifi_printer: async () => ON_EPSON });
    const key = field(s, 'printing-setup-printer-key') as (Field & { helperText?: string; autocomplete?: string }) | null;
    expect([key?.label, key?.type, key?.autocomplete, key?.helperText]).toEqual([
      'Contraseña de la impresora',
      'password',
      'off',
      'Viene en la hoja que imprime la impresora al encenderse y en su etiqueta.',
    ]);
    expect(s.inDoc('printing-setup-details')).not.toBeNull();
    expect(await markedOnPress(s.inDoc('printing-setup-submit'))).toEqual(['printer_key']);
    await ionValue(s.inDoc('printing-setup-printer-key'), 'k3y-0n-l4bel', 'ionInput');
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    expect(invoke).toHaveBeenCalledWith('erplora_set_up_wifi_printer', {
      brand: 'epson_wifi',
      ssid: 'Bar Pepe',
      password: 'clave 1',
      onStep: expect.any(FakeChannel),
      printer: { password: 'k3y-0n-l4bel' },
    });
    expect(s.wrapper.emitted('ready')?.[0]?.[0]).toMatchObject({ address: '192.168.100.176', port: 9100 });
    await s.wrapper.setProps({ open: false });
    // Ionic paints the window while it leaves: its keys go when it opens again, not as it closes (hub#4973).
    const leave = leaveOf('printing-setup');
    expect(leave?.leaving.fields).toContain('printing-setup-printer-key Contraseña de la impresora=k3y-0n-l4bel');
    expect(leave?.leaving).toEqual(leave?.pressed);
    await s.wrapper.setProps({ open: true });
    await flush();
    expect([field(s, 'printing-setup-printer-key')?.value ?? '', field(s, 'printing-setup-password')?.value ?? '']).toEqual(['', '']);
  });

  it('Epson WiFi’s «could not connect» says how its printer gives out its network instead of the button steps', async () => {
    let tries = 0;
    const { invoke, ...s } = await onEpson(
      { erplora_set_up_wifi_printer: () => (++tries === 1 ? Promise.reject('printer_network_unavailable') : new Promise(() => {})) },
      'k3y-0n-l4bel',
    );
    await click(s.inDoc('printing-setup-submit'));
    await flush();
    const notice = s.find('printing-setup-network-unavailable');
    expect(notice.find('.body').text()).toMatch(new RegExp(`^${EPSON_NETWORK.replace(/[.?]/g, '\\$&')}`));
    expect(notice.find('ol').exists()).toBe(false);
    await click(s.inDoc('printing-setup-details'));
    expect([field(s, 'printing-setup-printer-ssid')?.value, field(s, 'printing-setup-printer-address')?.value]).toEqual(['', '']);
    expect([field(s, 'printing-setup-printer-password'), s.inDoc('printing-setup-photo')]).toEqual([null, null]);
    expect(s.find('printing-setup-details-hint').text()).toBe('Cópialos de la hoja que imprime al encenderla sin cable de red.');
    await ionValue(s.inDoc('printing-setup-printer-ssid'), 'DIRECT-A1B2C3', 'ionInput');
    await click(s.inDoc('printing-setup-submit'));
    const asked = invoke.mock.calls.filter(([command]) => command === 'erplora_set_up_wifi_printer').map(([, args]) => args);
    expect(asked[1]).toMatchObject({ printer: { ssid: 'DIRECT-A1B2C3', password: 'k3y-0n-l4bel' } });
  });

  it('an Epson that did not show up, and one that does not answer as the app expects, each say so', async () => {
    for (const [why, testid, said] of [
      [
        'printer_unreachable',
        'printing-setup-unreachable',
        'La impresora no ha aparecido en la WiFi del negocio. Revisa la clave y que la red no sea solo WPA3, y vuelve a pulsar «Configurar». Si la tableta ya no encuentra la impresora, apágala y enciéndela sin cable de red.',
      ],
      [
        'printer_not_supported',
        'printing-setup-not-supported',
        'Esta impresora no es de las que la app sabe configurar. Ponle la WiFi con el programa de su fabricante y después búscala con «Buscar impresoras».',
      ],
    ]) {
      const s = await onEpson({ erplora_set_up_wifi_printer: () => Promise.reject(why) }, 'k3y-0n-l4bel');
      await click(s.inDoc('printing-setup-submit'));
      await flush();
      expect(words(s.find(testid).element), why).toBe(said);
    }
  });
});

