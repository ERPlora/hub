// «New printer» / «Edit printer» (PRINTING-F03, F04, F05): its name, connection, address (IP and port, MAC or
// queue; none for the system printer), paper, automatic cut, role and whether it is active, and its print profile
// folded under «Advanced». «Save» adds it or saves it and says so; a refusal is said at its field, in the server's words.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itTellsTheCorrectedFieldApart, refusedWithTheSameWords } from '../../../../base/frontend/__tests__/same-words-refusal';
import { unsavedChangesIn } from '../../../../base/frontend/lib/system-back';
import { click, ionToggle, ionValue, mountPrinting, settle } from '../__tests__/mount-printing';
import { printer } from '../__tests__/printers';
import type { PrinterDraft } from '../lib/discovery';
import type { PrinterOut } from '../../../../frontend/generated/operation-types/printing';
import PrinterAdvanced from './PrinterAdvanced.vue';
import PrinterModal from './PrinterModal.vue';

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

const TILL = printer('p1');

/** What a new printer is saved with unless the window says otherwise: an image, cut at the end. */
const AS_IMAGE = { auto_cut: true, print_mode: 'graphic', graphic_command: 'raster', encoding: 'cp858', code_table: 19 };

async function setup(printer: PrinterOut | null = null, draft: PrinterDraft | null = null, locale: 'en' | 'es' = 'en') {
  const m = await mountPrinting(PrinterModal, { props: { open: true, printer, draft }, locale });
  const field = (name: string) => m.inDoc(`printing-printer-${name.replaceAll('_', '-')}`);
  const submit = () => click(m.inDoc('printing-printer-submit'));
  const advanced = () => m.inDoc('printing-printer-advanced');
  const unfolded = () => prop(advanced(), 'value') === 'advanced';
  return { ...m, field, submit, advanced, unfolded };
}

describe('PrinterModal', () => {
  it('adds a network printer: port 9100 and 80 mm unless told', async () => {
    const s = await setup();
    expect(s.inDoc('printing-printer')?.getAttribute('aria-label')).toBe('New printer');
    expect(prop(s.field('port'), 'value')).toBe('9100');
    // The app fits each line to the printer's paper.
    expect(s.find('printing-printer-paper-hint').text()).toBe('Kept with the printer: the ERPlora app fits each line to the paper (58 mm: 32 characters, 80 mm: 48).');
    await ionValue(s.field('name'), ' Till ', 'ionInput');
    await ionValue(s.field('address'), '192.168.1.50', 'ionInput');
    s.answer(201, { ...TILL });
    await s.submit();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/printing/printers',
        query: {},
        body: { name: 'Till', kind: 'network', address: '192.168.1.50', port: 9100, paper_width: 80, usage: 'receipt', is_active: true, ...AS_IMAGE },
      },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Printer added');
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('a printer the search found starts filled in, and is added as it came (PRINTING-F02)', async () => {
    const s = await setup(null, { name: 'MTP-II', kind: 'bluetooth', address: 'AA:BB:CC:DD:EE:FF', port: null, paper_width: 58 });
    expect(s.inDoc('printing-printer')?.getAttribute('aria-label')).toBe('New printer');
    expect([prop(s.field('name'), 'value'), prop(s.field('kind'), 'value'), prop(s.field('address'), 'value'), prop(s.field('paper'), 'value')]).toEqual([
      'MTP-II',
      'bluetooth',
      'AA:BB:CC:DD:EE:FF',
      58,
    ]);
    s.answer(201, { ...TILL, name: 'MTP-II' });
    await s.submit();
    expect(s.sent()[0].body).toEqual({
      name: 'MTP-II',
      kind: 'bluetooth',
      address: 'AA:BB:CC:DD:EE:FF',
      port: null,
      paper_width: 58,
      usage: 'receipt',
      is_active: true,
      ...AS_IMAGE,
    });
  });

  it('a Bluetooth printer asks for its MAC and has no port', async () => {
    const s = await setup();
    await ionValue(s.field('kind'), 'bluetooth');
    expect(s.field('port')).toBeNull();
    expect(prop(s.field('address'), 'label')).toBe('Bluetooth MAC');
    await ionValue(s.field('name'), 'Kitchen', 'ionInput');
    await ionValue(s.field('address'), 'AA:BB:CC:DD:EE:FF', 'ionInput');
    await ionValue(s.field('usage'), 'kitchen');
    await ionValue(s.field('paper'), 58);
    s.answer(201, { ...TILL, kind: 'bluetooth' });
    await s.submit();
    expect(s.sent()[0].body).toEqual({
      name: 'Kitchen',
      kind: 'bluetooth',
      address: 'AA:BB:CC:DD:EE:FF',
      port: null,
      paper_width: 58,
      usage: 'kitchen',
      is_active: true,
      ...AS_IMAGE,
    });
  });

  it('the system printer has no address and prints receipts and A4 documents', async () => {
    const s = await setup();
    await ionValue(s.field('kind'), 'system');
    expect(s.field('address')).toBeNull();
    expect(s.field('paper')).toBeNull();
    expect(prop(s.field('usage'), 'disabled')).toBe(true);
    expect(s.find('printing-printer-system-hint').exists()).toBe(true);
    // It prints A4 pages from the computer: no cut, no print profile.
    expect(s.field('auto-cut')).toBeNull();
    expect(s.advanced()).toBeNull();
    await ionValue(s.field('name'), 'Office', 'ionInput');
    s.answer(201, { ...TILL, kind: 'system' });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ kind: 'system', address: '', port: null, usage: 'receipt' });
  });

  it('a network printer’s address says how to print its configuration sheet, letting go of FEED as it starts', async () => {
    const en = await setup();
    expect(prop(en.field('address'), 'helperText')).toBe(
      'Type the IP on its configuration sheet: to print it, switch the printer on holding the feed button (FEED) down and let go as soon as it starts printing.',
    );
    const es = await setup(null, null, 'es');
    expect(prop(es.field('address'), 'helperText')).toBe(
      'Escribe la IP de su hoja de configuración: para imprimirla, enciende la impresora con el botón de avance (FEED) pulsado y suéltalo en cuanto empiece a imprimir.',
    );
  });

  it('edits a printer from its values and saves it by its id', async () => {
    const s = await setup(TILL);
    expect(s.inDoc('printing-printer')?.getAttribute('aria-label')).toBe('Edit printer');
    expect(prop(s.field('name'), 'value')).toBe('Till');
    expect(prop(s.field('address'), 'value')).toBe('192.168.1.50');
    await ionValue(s.field('name'), 'Front till', 'ionInput');
    await ionToggle(s.field('active'), false);
    s.answer(200, { ...TILL, name: 'Front till', is_active: false });
    await s.submit();
    expect(s.sent()[0]).toMatchObject({
      path: '/api/printing/printers/update',
      body: { printer_id: 'p1', name: 'Front till', is_active: false, kind: 'network', address: '192.168.1.50', port: 9100, ...AS_IMAGE },
    });
    expect(toastSuccess).toHaveBeenCalledWith('Printer saved');
  });

  it('a name is required and the server’s refusal is said at its field', async () => {
    const s = await setup();
    await s.submit();
    expect(prop(s.field('name'), 'errorText')).toBe('Give the printer a name.');
    expect(s.sent()).toEqual([]);
    await ionValue(s.field('name'), 'Till', 'ionInput');
    await ionValue(s.field('address'), 'nope nope', 'ionInput');
    const message = 'Type a valid IP or network name (for example 192.168.1.100).';
    s.answer(422, { error: { code: 'invalid_payload', message, fields: { address: message } } });
    await s.submit();
    expect(prop(s.field('address'), 'errorText')).toBe(message);
  });
});

describe('PrinterModal: the paper is cut at the end, and the print profile is folded under «Advanced» (PRINTING-F03, F05)', () => {
  const PROFILE = ['print-mode', 'encoding', 'code-table', 'graphic-command'];
  const profileShown = (s: Awaited<ReturnType<typeof setup>>) => PROFILE.map((name) => prop(s.field(name), 'value'));

  it('«Automatic cut» is in sight, on for a new printer, and saved as set', async () => {
    const s = await setup();
    expect(prop(s.field('auto-cut'), 'checked')).toBe(true);
    expect(s.advanced()?.contains(s.field('auto-cut'))).toBe(false);
    await ionValue(s.field('name'), 'Till', 'ionInput');
    await ionValue(s.field('address'), '192.168.1.50', 'ionInput');
    await ionToggle(s.field('auto-cut'), false);
    s.answer(201, { ...TILL, auto_cut: false });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ auto_cut: false });
  });

  it('a printer that does not cut opens with its cut off', async () => {
    const s = await setup({ ...TILL, auto_cut: false });
    expect(prop(s.field('auto-cut'), 'checked')).toBe(false);
  });

  it('no print mode nor character set in sight: they are folded under «Advanced», with what the printer has', async () => {
    const s = await setup(TILL);
    expect(s.unfolded()).toBe(false);
    expect(PROFILE.every((name) => s.advanced()?.contains(s.field(name)))).toBe(true);
    expect(profileShown(s)).toEqual(['graphic', 'cp858', '19', 'raster']);
    expect(s.wrapper.findComponent(PrinterAdvanced).props('printer')).toEqual(TILL);
  });

  it('a new printer has no lettered test yet, and its profile starts as an image', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(PrinterAdvanced).props('printer')).toBeNull();
    expect(profileShown(s)).toEqual(['graphic', 'cp858', '19', 'raster']);
  });

  it('what «Advanced» says is saved with the printer; an empty code table selects none', async () => {
    const s = await setup({ ...TILL, print_mode: 'text', encoding: 'cp850', code_table: 2 });
    expect(profileShown(s)).toEqual(['text', 'cp850', '2', 'raster']);
    await ionValue(s.field('code-table'), '', 'ionInput');
    await ionValue(s.field('graphic-command'), 'column');
    s.answer(200, { ...TILL });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ print_mode: 'text', encoding: 'cp850', code_table: null, graphic_command: 'column' });
  });

  it('a refusal of a field under «Advanced» unfolds it and is said at that field', async () => {
    const s = await setup(TILL);
    const message = 'The code table goes from 0 to 255.';
    await ionValue(s.field('code-table'), '300', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message, fields: { code_table: message } } });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ code_table: 300 });
    expect(s.unfolded()).toBe(true);
    expect(prop(s.field('code-table'), 'errorText')).toBe(message);
  });

  it('a port or a code table typed with a comma («91,5», «1,5») is sent as typed, for the server to refuse at its field, never as 91 or 1', async () => {
    const s = await setup(TILL);
    await ionValue(s.field('port'), '91,5', 'ionInput');
    await ionValue(s.field('code-table'), '1,5', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Enter a whole number.', fields: { port: 'Enter a whole number.' } } });
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ port: '91,5', code_table: '1,5' });
  });

  it('a line the lettered test chose is the window’s profile: Back does not ask for it, and «Save» keeps it', async () => {
    const s = await setup(TILL);
    const chosen = { ...TILL, print_mode: 'text', encoding: 'cp1252', code_table: 16 } as PrinterOut;
    s.wrapper.findComponent(PrinterAdvanced).vm.$emit('chosen', chosen);
    await settle();
    expect(profileShown(s)).toEqual(['text', 'cp1252', '16', 'raster']);
    expect(unsavedChangesIn(s.inDoc('printing-printer')!)).toBeUndefined();
    s.answer(200, chosen);
    await s.submit();
    expect(s.sent()[0].body).toMatchObject({ print_mode: 'text', encoding: 'cp1252', code_table: 16 });
  });

  it('after the line is chosen, a change under «Advanced» still asks before closing', async () => {
    const s = await setup(TILL);
    s.wrapper.findComponent(PrinterAdvanced).vm.$emit('chosen', { ...TILL, print_mode: 'text', encoding: 'cp1252', code_table: 16 });
    await settle();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('printing-printer'),
      change: () => ionValue(s.field('encoding'), 'cp850'),
      restore: () => ionValue(s.field('encoding'), 'cp1252'),
    });
  });

  it('opens folded again each time', async () => {
    const s = await setup(TILL);
    await ionValue(s.advanced(), 'advanced');
    expect(s.unfolded()).toBe(true);
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.unfolded()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup(TILL, null, 'es');
    expect(s.find('printing-printer-paper-hint').text()).toBe(
      'Se guarda con la impresora: la app de ERPlora ajusta cada línea al papel (58 mm: 32 caracteres, 80 mm: 48).',
    );
    expect(prop(s.field('auto-cut'), 'ariaLabel') ?? s.field('auto-cut')?.getAttribute('aria-label')).toBe('Corte automático');
  });
});

describe('PrinterModal: a refused field, corrected, loses its mark without saving again (hub#1470)', () => {
  const TAKEN = 'There is already a printer with that name.';
  const KEYS = ['name', 'address', 'port', 'usage', 'print_mode', 'graphic_command', 'encoding', 'code_table'];
  /** The fields a person chooses in, with another value than the window opened with. */
  const CHOSEN: Record<string, string> = { usage: 'kitchen', print_mode: 'text', graphic_command: 'column', encoding: 'cp850' };

  /** The window with a network printer filled in, its «Save» answered with `refusal`. */
  async function refused(refusal: object, locale: 'en' | 'es' = 'en', status = 422) {
    const s = await setup(null, null, locale);
    await ionValue(s.field('name'), 'Till', 'ionInput');
    await ionValue(s.field('address'), '192.168.1.50', 'ionInput');
    s.answer(status, refusal);
    return s;
  }

  const marks = (field: Element | null) => ['ion-invalid', 'ion-touched'].map((mark) => !!field?.classList.contains(mark));

  it('a taken name is said once, under the name: typing another one takes its mark away, before «Save» is pressed again', async () => {
    const s = await refused({ error: { code: 'printing.printer_exists', message: TAKEN, fields: { name: TAKEN } } }, 'en', 409);
    await s.submit();
    expect(prop(s.field('name'), 'errorText')).toBe(TAKEN);
    expect(s.inDoc('printing-printer-error')).toBeNull();
    s.field('name')?.dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('name'), 'Front till', 'ionInput');
    expect(prop(s.field('name'), 'errorText') ?? '').toBe('');
    expect(marks(s.field('name'))).toEqual([false, false]);
    expect(s.inDoc('printing-printer-error')).toBeNull();
    expect(s.sent()).toHaveLength(1);
  });

  it('an empty name: typing one takes «Give the printer a name.» and its mark away', async () => {
    const s = await setup();
    await s.submit();
    expect(prop(s.field('name'), 'errorText')).toBe('Give the printer a name.');
    expect(marks(s.field('name'))).toEqual([true, true]);
    await ionValue(s.field('name'), 'Till', 'ionInput');
    expect(prop(s.field('name'), 'errorText') ?? '').toBe('');
    expect(marks(s.field('name'))).toEqual([false, false]);
    expect(s.sent()).toEqual([]);
  });

  it.each(KEYS)('refused with the others, %s is marked as Ionic shows a refusal, and corrected alone loses its mark', async (key) => {
    const s = await refused(refusedWithTheSameWords(KEYS));
    await s.submit();
    expect(KEYS.map((k) => marks(s.field(k)))).toEqual(KEYS.map(() => [true, true]));
    const field = s.field(key);
    if (CHOSEN[key]) await ionValue(field, CHOSEN[key]);
    else {
      field?.dispatchEvent(new Event('input', { bubbles: true }));
      await ionValue(field, `${String(prop(field, 'value') ?? '')}1`, 'ionInput');
    }
    expect(KEYS.map((k) => marks(s.field(k)))).toEqual(KEYS.map((k) => (k === key ? [false, false] : [true, true])));
  });

  itTellsTheCorrectedFieldApart(KEYS, async (locale, refusal) => {
    const s = await refused(refusal, locale);
    return { field: s.field, send: s.submit, settle };
  });
});

describe('PrinterModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('printing-printer'),
      change: () => ionValue(s.field('address'), '192.168.1.50', 'ionInput'),
      restore: () => ionValue(s.field('address'), '', 'ionInput'),
    });
  });
});
