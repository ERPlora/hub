// «Search printers» (PRINTING-F02): inside the app it asks the device what printers it reaches and lists
// them, each with «Add» (the draft of «New printer») or «Already added»; it says why it found nothing —
// a browser cannot look, the device denied the permission, the app is not linked to this business, the
// scan failed, or nothing answered — and always offers «Add by its address».
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, flush, mountPrinting } from '../__tests__/mount-printing';
import { draftOf, type FoundPrinter } from '../lib/discovery';
import DiscoverPrintersModal from './DiscoverPrintersModal.vue';

type Win = { __TAURI__?: unknown };

const EPSON: FoundPrinter = { id: 'network:192.168.1.50:9100', name: 'EPSON TM-T20III', type: 'network', category: 'unknown', status: 'ready', paper_width: 80 };
const MTP: FoundPrinter = { id: 'bluetooth:aa:bb:cc:dd:ee:ff', name: 'MTP-II', type: 'bluetooth', category: 'unknown', status: 'ready', paper_width: 58 };

const IGGUAL = { id: 'iggual', name: 'Iggual' };

function inApp(invoke: (command: string) => Promise<unknown>): void {
  (window as Win).__TAURI__ = { core: { invoke: vi.fn(invoke) } };
}

async function setup(locale: 'en' | 'es' = 'en', known: string[] = []) {
  const m = await mountPrinting(DiscoverPrintersModal, { locale, props: { open: true, known } });
  await flush();
  return m;
}

afterEach(() => delete (window as Win).__TAURI__);

describe('DiscoverPrintersModal', () => {
  it('a browser is told it cannot search, in the person’s language, and offered the address', async () => {
    const s = await setup('es');
    expect(s.inDoc('printing-discover')?.getAttribute('aria-label')).toBe('Buscar impresoras');
    expect(s.find('printing-discover-browser').text()).toBe('Desde el navegador no se puede buscar impresoras: añádela por su dirección.');
    expect(s.find('printing-discover-again').exists()).toBe(false);
    await click(s.inDoc('printing-discover-submit'));
    expect(s.wrapper.emitted('manual')).toHaveLength(1);
  });

  it('inside the app it lists what the device found: «Add» opens the draft, one already added says so', async () => {
    inApp(async () => ({ status: 'scanned', printers: [EPSON, MTP] }));
    const s = await setup('en', ['bluetooth:AA:BB:CC:DD:EE:FF']);
    const rows = [...s.inDoc('printing-discover')!.querySelectorAll('[data-testid="printing-discover-row"]')];
    const read = (row: Element) => [row.querySelector('h3'), row.querySelector('p'), row.querySelector('ion-button, ion-note')].map((el) => el?.textContent?.trim());
    expect(rows.map(read)).toEqual([
      ['EPSON TM-T20III', 'Network · 192.168.1.50:9100', 'Add'],
      ['MTP-II', 'Bluetooth · AA:BB:CC:DD:EE:FF', 'Already added'],
    ]);
    expect(s.find('printing-discover-row-1-add').exists()).toBe(false);
    await click(s.inDoc('printing-discover-row-0-add'));
    expect(s.wrapper.emitted('add')).toEqual([[draftOf(EPSON)]]);
  });

  it('a printer the device found without a name is named in the person’s language, and «Add» keeps that name', async () => {
    const nameless = { ...EPSON, name: '' };
    const queue = { ...EPSON, id: 'usb:EPSON_TM_T20', type: 'usb', name: '' };
    inApp(async () => ({ status: 'scanned', printers: [nameless, { ...MTP, name: ' ' }, queue] }));
    const es = await setup('es');
    const names = () => [...es.inDoc('printing-discover')!.querySelectorAll('[data-testid="printing-discover-row"] h3')].map((h3) => h3.textContent?.trim());
    expect(names()).toEqual(['Impresora de red (192.168.1.50)', 'Impresora Bluetooth (AA:BB:CC:DD:EE:FF)', 'Impresora USB (EPSON_TM_T20)']);
    await click(es.inDoc('printing-discover-row-0-add'));
    expect(es.wrapper.emitted('add')).toEqual([[{ ...draftOf(nameless), name: 'Impresora de red (192.168.1.50)' }]]);
    const en = await setup('en');
    const rows = [...en.inDoc('printing-discover')!.querySelectorAll('[data-testid="printing-discover-row"] h3')].map((h3) => h3.textContent?.trim());
    expect(rows).toEqual(['Network printer (192.168.1.50)', 'Bluetooth printer (AA:BB:CC:DD:EE:FF)', 'USB printer (EPSON_TM_T20)']);
  });

  it('searches while it waits for the device, and again on «Search again»', async () => {
    let answer: (value: unknown) => void = () => {};
    inApp((command) => (command === 'erplora_discover_printers' ? new Promise((resolve) => (answer = resolve)) : Promise.reject('Command not found')));
    const s = await setup();
    expect(s.find('printing-discover-searching').text()).toBe('Searching for printers…');
    answer({ status: 'scanned', printers: [] });
    await flush();
    expect(s.find('printing-discover-empty').text()).toContain('No printer found.');
    const invoke = ((window as Win).__TAURI__ as { core: { invoke: ReturnType<typeof vi.fn> } }).core.invoke;
    await click(s.inDoc('printing-discover-again'));
    expect(invoke.mock.calls.filter(([command]) => command === 'erplora_discover_printers')).toHaveLength(2);
  });

  it('«Search again» reads as a button, never as loose text: outlined, with its icon', async () => {
    inApp(async () => ({ status: 'scanned', printers: [] }));
    const s = await setup();
    const again = s.wrapper.findAllComponents(IonButton).find((button) => button.attributes('data-testid') === 'printing-discover-again')!;
    expect(again.props('fill')).toBe('outline');
    expect(again.findComponent(HubIcon).props('name')).toBe('ion:refresh-outline');
  });

  it('says the device denied the permission, never «no printers»', async () => {
    inApp(async () => ({ status: 'local_network_permission_denied', permission: 'NEARBY_WIFI_DEVICES' }));
    const s = await setup();
    expect(s.find('printing-discover-denied').text()).toBe(
      'The app is not allowed to search the local network: allow it in the device’s settings and search again.',
    );
    expect(s.find('printing-discover-empty').exists()).toBe(false);
    expect(s.find('printing-discover-again').exists()).toBe(true);
  });

  it('an app not linked to this business, and a failed scan, are said in words, never the device’s code', async () => {
    inApp(() => Promise.reject('not_the_linked_hub'));
    const unlinked = await setup();
    expect(unlinked.find('printing-discover-unlinked').text()).toBe(
      'This app is not linked to this business: open the business from the app to search for its printers.',
    );
    expect(unlinked.inDoc('printing-discover')?.textContent).not.toContain('not_the_linked_hub');
    inApp(() => Promise.reject('mDNS socket closed'));
    const failed = await setup();
    expect(failed.find('printing-discover-failed').text()).toBe('Could not search for printers.');
    expect(failed.inDoc('printing-discover')?.textContent).not.toContain('mDNS');
  });

  it('offers «Set up my network printer» when the app can set up a brand, with the brands it can', async () => {
    inApp(async (command) => (command === 'erplora_printer_setup_brands' ? [IGGUAL] : { status: 'scanned', printers: [] }));
    const s = await setup('es');
    const action = s.find('printing-discover-set-up');
    expect(action.text()).toBe('Configurar mi impresora de red');
    await click(action.element);
    expect(s.wrapper.emitted('setUp')).toEqual([[[IGGUAL]]]);
  });

  it('does not offer it in a browser nor in an app that cannot set up a printer', async () => {
    const browser = await setup();
    expect(browser.find('printing-discover-set-up').exists()).toBe(false);
    inApp(async (command) => (command === 'erplora_printer_setup_brands' ? Promise.reject('Command not found') : { status: 'scanned', printers: [] }));
    const older = await setup();
    expect(older.find('printing-discover-empty').exists()).toBe(true);
    expect(older.find('printing-discover-set-up').exists()).toBe(false);
  });
});
