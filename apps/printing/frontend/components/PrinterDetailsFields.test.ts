// The details of a WiFi printer the app could not reach by itself (PRINTING-F27): the network it gives out, that
// network's key and its address, with how to read them from its configuration sheet. «Fill in from a photo» takes or
// picks a photo of the sheet, which the assistant reads into the fields for the person to check; it is offered only
// while the plan has the assistant and messages left (BASE-F104), and every answer that fills nothing is said in words.
import { FilePicker } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { flush, ionValue, mountPrinting, settle } from '../__tests__/mount-printing';
import { factoryDetails } from '../lib/setup';
import type { PrinterSheetOut } from '../../../../frontend/generated/operation-types/printing';
import PrinterDetailsFields from './PrinterDetailsFields.vue';

const FACTORY_DETAILS = factoryDetails('iggual_wifi');

type Field = Element & { value?: unknown; label?: unknown; type?: unknown; disabled?: boolean };

const USAGE = '/api/assistant/usage';
const READ = '/api/printing/printers/read_sheet';
const ROOM = { used: 3, limit: 30, resets_at: '2027-01-01T00:00:00Z', demo: false };
const SHEET: PrinterSheetOut = { mode: 'ap', ssid: 'HF-A11', password: 'clave 2', address: '192.168.4.1', failure: '' };

interface Options {
  locale?: 'en' | 'es';
  usage?: unknown;
  sheet?: unknown;
  disabled?: boolean;
  more?: Record<string, unknown>;
}

async function setup(options: Options = {}) {
  const answers = { [USAGE]: [200, options.usage ?? ROOM], [READ]: [200, options.sheet ?? SHEET] } as const;
  const m = await mountPrinting(PrinterDetailsFields, {
    locale: options.locale,
    props: { details: { ...FACTORY_DETAILS }, disabled: options.disabled ?? false, brand: 'iggual_wifi', ...options.more },
    answers: answers as never,
  });
  await settle();
  const field = (testid: string) => m.inDoc(testid) as Field | null;
  const lastDetails = () => m.wrapper.emitted('update:details')?.at(-1)?.[0];
  return { ...m, field, lastDetails };
}

async function choose(input: Element | null, file = new File(['jpeg'], 'sheet.jpg', { type: 'image/jpeg' })) {
  if (!input) throw new Error('no file input');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await settle();
  await flush();
}

describe('PrinterDetailsFields', () => {
  it('shows the printer’s three details as they come from the factory, with how to read them from its sheet', async () => {
    const s = await setup({ locale: 'es' });
    expect([s.field('printing-setup-printer-ssid')?.label, s.field('printing-setup-printer-ssid')?.value]).toEqual(['Red de la impresora', 'Printer']);
    const key = s.field('printing-setup-printer-password');
    expect([key?.label, key?.type, key?.value]).toEqual(['Clave de esa red', 'password', '']);
    expect(key?.querySelector('ion-input-password-toggle')?.getAttribute('show-label')).toBe('Mostrar la clave');
    expect([s.field('printing-setup-printer-address')?.label, s.field('printing-setup-printer-address')?.value]).toEqual([
      'Dirección de la impresora',
      '10.10.100.254',
    ]);
    expect(s.find('printing-setup-details-hint').text()).toBe(
      'Corrígelos con lo que dice la hoja de configuración de tu impresora. Para imprimirla, enciende la impresora con FEED pulsado y suéltalo en cuanto empiece a imprimir: sale solo la hoja larga.',
    );
  });

  // Holding FEED past the long sheet prints the short paper that starts changing the printer's mode, so the hint
  // says when to let go, in the same words as the notebook.
  it('says in English to let go of FEED as soon as the configuration sheet starts printing', async () => {
    const s = await setup({ locale: 'en' });
    expect(s.find('printing-setup-details-hint').text()).toBe(
      "Correct them with what your printer's configuration sheet says. To print it, switch the printer on holding FEED down and let go as soon as it starts printing: only the long sheet comes out.",
    );
  });

  it('what the person types becomes the printer’s details', async () => {
    const s = await setup();
    await ionValue(s.inDoc('printing-setup-printer-address'), '192.168.4.1', 'ionInput');
    expect(s.lastDetails()).toEqual({ ...FACTORY_DETAILS, address: '192.168.4.1' });
  });

  it('«Fill in from a photo» takes a photo of the sheet, and another icon picks one already taken', async () => {
    const s = await setup({ locale: 'es' });
    for (const [testid, label] of [
      ['printing-setup-photo', 'Rellenar con una foto'],
      ['printing-setup-photo-pick', 'Elegir una foto ya hecha'],
    ]) {
      const button = s.find(testid);
      expect([button.text(), button.attributes('aria-label'), button.attributes('title')], testid).toEqual(['', label, label]);
      expect(button.find('[slot="icon-only"]').exists(), testid).toBe(true);
    }
    const camera = s.find('printing-setup-photo-camera-input');
    const picker = s.find('printing-setup-photo-input');
    expect([camera.attributes('accept'), camera.attributes('capture')]).toEqual(['image/*', 'environment']);
    expect([picker.attributes('accept'), picker.attributes('capture')]).toEqual(['image/*', undefined]);
  });

  it('takes and picks the photo through two file pickers named by their icons', async () => {
    const s = await setup();
    const pickers = s.wrapper.findAllComponents(FilePicker).map((picker) => [
      picker.props('title'), picker.props('accept'), picker.props('capture'), picker.props('testid'),
    ]);
    expect(pickers).toEqual([
      ['Fill in from a photo', 'image/*', 'environment', 'printing-setup-photo-camera-input'],
      ['Choose a photo already taken', 'image/*', undefined, 'printing-setup-photo-input'],
    ]);
  });

  it('each photo icon opens its own picker', async () => {
    const s = await setup();
    const clicks: string[] = [];
    for (const id of ['printing-setup-photo-camera-input', 'printing-setup-photo-input']) {
      s.find(id).element.addEventListener('click', () => clicks.push(id));
    }
    await s.find('printing-setup-photo').trigger('click');
    await s.find('printing-setup-photo-pick').trigger('click');
    expect(clicks).toEqual(['printing-setup-photo-camera-input', 'printing-setup-photo-input']);
  });

  it('is not offered with a plan without the assistant or the month’s messages used up', async () => {
    for (const usage of [{ ...ROOM, limit: 0 }, { ...ROOM, used: 30 }]) {
      const s = await setup({ usage });
      expect(s.find('printing-setup-photo').exists(), JSON.stringify(usage)).toBe(false);
      expect(s.find('printing-setup-photo-pick').exists()).toBe(false);
    }
  });

  it('a photo read fills the fields for the person to check, and nothing goes to the printer yet', async () => {
    const s = await setup();
    await choose(s.inDoc('printing-setup-photo-camera-input'));
    const sent = s.sent().filter((call) => call.path === READ);
    expect(sent).toEqual([{ method: 'POST', path: READ, query: {}, body: { content_base64: btoa('jpeg') } }]);
    expect(s.lastDetails()).toEqual({ ssid: 'HF-A11', password: 'clave 2', address: '192.168.4.1' });
    expect(s.wrapper.find('[data-testid^="printing-setup-photo-"][data-testid$="-notice"]').exists()).toBe(false);
  });

  it('a sheet in client mode says the printer is looking for a WiFi, with the button steps', async () => {
    const s = await setup({ locale: 'es', sheet: { mode: 'sta', ssid: '', password: '', address: '', failure: '' } });
    await choose(s.inDoc('printing-setup-photo-input'));
    const notice = s.find('printing-setup-photo-client-notice');
    expect(notice.find('.body').text()).toContain('Tu impresora está buscando una WiFi en vez de emitir la suya. Haz que emita su red:');
    expect(notice.findAll('ol > li')).toHaveLength(5);
    expect(s.lastDetails()).toBeUndefined();
  });

  it('a photo with nothing of the printer, and an assistant that did not read it, say so and the fields stay', async () => {
    for (const [failure, testid, heading] of [
      ['unreadable', 'printing-setup-photo-nothing-notice', 'No hemos encontrado los datos de la impresora en esta foto.'],
      ['quota', 'printing-setup-photo-quota-notice', 'Lecturas con IA del mes agotadas'],
      ['unavailable', 'printing-setup-photo-unavailable-notice', 'El asistente no contestó'],
    ]) {
      const s = await setup({ locale: 'es', sheet: { mode: '', ssid: '', password: '', address: '', failure } });
      await choose(s.inDoc('printing-setup-photo-input'));
      const notice = s.find(testid);
      expect([notice.find('.heading').text(), notice.find('.body').text()], failure).toEqual([heading, 'Puedes escribirlos a mano.']);
      expect(s.lastDetails()).toBeUndefined();
    }
  });

  it('a reading that does not come back is an assistant that did not answer', async () => {
    const s = await setup({ locale: 'es' });
    s.answerBy({ [USAGE]: [200, ROOM], [READ]: [500, { error: { code: 'internal', message: 'boom' } }] });
    await choose(s.inDoc('printing-setup-photo-input'));
    expect(s.find('printing-setup-photo-unavailable-notice').find('.heading').text()).toBe('El asistente no contestó');
  });

  it('nothing is changed while the set-up works', async () => {
    const s = await setup({ disabled: true });
    for (const testid of ['printing-setup-printer-ssid', 'printing-setup-printer-password', 'printing-setup-printer-address', 'printing-setup-photo', 'printing-setup-photo-pick']) {
      expect(s.field(testid)?.disabled, testid).toBe(true);
    }
  });

  it('a brand whose password the window asks apart, and whose sheet the assistant does not read, shows the other two', async () => {
    const s = await setup({ locale: 'es', more: { brand: 'epson_wifi', withPassword: false, photo: false, details: { ssid: '', password: '', address: '' } } });
    expect(s.field('printing-setup-printer-password')).toBeNull();
    expect([s.field('printing-setup-printer-ssid')?.value, s.field('printing-setup-printer-address')?.value]).toEqual(['', '']);
    expect(s.find('printing-setup-photo').exists()).toBe(false);
    expect(s.sent().filter((call) => call.path === USAGE)).toEqual([]);
    expect(s.find('printing-setup-details-hint').text()).toBe('Cópialos de la hoja que imprime al encenderla sin cable de red.');
  });
});
