// «Set up my network printer» (PRINTING-F25): on opening, it asks the app which printers of the brand
// answer — a new one at its factory address too —, each with its address, whether it takes it from the
// router and «Set up» (or «Add» when it already does, «Already added» when the business has it there).
// Setting one up waits for the printer to come back and hands the draft of «New printer» to the page. Every
// refusal of the device is said in words, and «Search again» is always there.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, flush, mountPrinting } from '../__tests__/mount-printing';
import SetUpPrinterModal from './SetUpPrinterModal.vue';

type Win = { __TAURI__?: unknown };
type Answers = Record<string, (args?: Record<string, unknown>) => Promise<unknown>>;

const IGGUAL = { id: 'iggual', name: 'Iggual' };
const FACTORY = { mac: '00:52:2C:AA:32:C5', ip: '192.168.1.100', automatic: false };
const AUTOMATIC = { mac: '00:52:2C:00:00:01', ip: '192.168.100.20', automatic: true };
const SET_UP = { id: 'network:192.168.100.174:9100', name: 'Iggual (192.168.100.174)', type: 'network', status: 'ready', paper_width: 80 };

function inApp(answers: Answers) {
  const invoke = vi.fn((command: string, args?: Record<string, unknown>) => answers[command]?.(args) ?? Promise.reject(`no ${command}`));
  (window as Win).__TAURI__ = { core: { invoke } };
  return invoke;
}

async function setup(locale: 'en' | 'es' = 'en', known: string[] = []) {
  const m = await mountPrinting(SetUpPrinterModal, { locale, props: { open: true, brands: [IGGUAL], known } });
  await flush();
  return m;
}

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
    for (const [why, testid, words] of [
      ['local_network_permission_denied', 'printing-setup-denied', 'La app no tiene permiso para buscar en la red local: dáselo en los ajustes del dispositivo y vuelve a buscar.'],
      ['not_the_linked_hub', 'printing-setup-unlinked', 'Esta app no está vinculada a este negocio: ábrelo desde la app para buscar sus impresoras.'],
      ['io_error', 'printing-setup-failed', 'No se pudo buscar impresoras.'],
    ]) {
      inApp({ erplora_find_printers_to_set_up: () => Promise.reject(why) });
      const refused = await setup('es');
      expect(refused.find(testid).text(), why).toBe(words);
      expect(refused.inDoc('printing-setup')?.textContent).not.toContain(why);
    }
  });

  it('shows that it is searching while the device looks', async () => {
    inApp({ erplora_find_printers_to_set_up: () => new Promise(() => {}) });
    const s = await setup('es');
    expect(s.find('printing-setup-searching').text()).toBe('Buscando impresoras Iggual…');
  });
});
