// «Advanced» of the printer window (PRINTING-F03, F05): folded, because every printer prints as an image and needs no
// setting; inside, what it is for, the lettered test of a saved printer and the print profile's own fields.
import { describe, expect, it } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import { ADMIN, ionValue, mountPrinting } from '../__tests__/mount-printing';
import { printer } from '../__tests__/printers';
import type { PrinterOut } from '../../../../frontend/generated/operation-types/printing';
import EncodingProbe from './EncodingProbe.vue';
import PrinterAdvanced, { type PrinterProfile } from './PrinterAdvanced.vue';

const PROFILE: PrinterProfile = { print_mode: 'graphic', graphic_command: 'raster', encoding: 'cp858', code_table: 19 };
const TILL = printer('p1');

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];

interface Options {
  printer?: PrinterOut | null;
  fieldErrors?: Record<string, string>;
  locale?: 'en' | 'es';
  session?: typeof ADMIN;
}

async function setup({ printer = TILL, fieldErrors = {}, locale = 'en', session = ADMIN }: Options = {}) {
  const m = await mountPrinting(PrinterAdvanced, { props: { printer, fieldErrors, profile: PROFILE }, locale, session });
  const section = () => m.find('printing-printer-advanced').element;
  /** Ionic's accordion group says its open accordion by its value: «advanced», or none. */
  const unfolded = () => prop(section(), 'value') === 'advanced';
  const field = (name: string) => m.wrapper.find(`[data-testid="printing-printer-${name}"]`).element ?? null;
  const unfold = () => ionValue(section(), 'advanced');
  const profiles = () => (m.wrapper.emitted('update:profile') ?? []).map(([profile]) => profile);
  return { ...m, section, unfolded, field, unfold, profiles };
}

describe('PrinterAdvanced', () => {
  it('is folded, under «Advanced», and says when it is needed', async () => {
    const s = await setup();
    expect(s.section().tagName).toBe('ION-ACCORDION-GROUP');
    expect(s.unfolded()).toBe(false);
    // In the test page Ionic's label keeps its text out of `textContent`: it is read as written.
    expect(s.find('printing-printer-advanced-summary').html()).toContain('>Advanced</ion-label>');
    expect(s.find('printing-printer-advanced-hint').text()).toBe(
      'Only if the paper comes out wrong as an image: print the lettered test and choose the line that shows € correctly.',
    );
    await s.unfold();
    expect(s.unfolded()).toBe(true);
    // A choice inside it speaks with the same event: it does not fold it.
    await ionValue(s.field('print-mode'), 'text');
    expect(s.unfolded()).toBe(true);
    await ionValue(s.section(), undefined);
    expect(s.unfolded()).toBe(false);
  });

  it('holds the print profile’s fields with what the printer has', async () => {
    const s = await setup();
    const values = ['print-mode', 'encoding', 'code-table', 'graphic-command'].map((name) => prop(s.field(name), 'value'));
    expect(values).toEqual(['graphic', 'cp858', '19', 'raster']);
    const labels = ['print-mode', 'encoding', 'code-table', 'graphic-command'].map((name) => prop(s.field(name), 'label'));
    expect(labels).toEqual(['Print mode', 'Character set', 'Code table', 'Graphic command']);
    const options = (name: string) => [...(s.field(name)?.querySelectorAll('ion-select-option') ?? [])].map((o) => o.textContent?.trim());
    expect(options('print-mode')).toEqual(['Graphic', 'Text']);
    expect(options('encoding')).toEqual([
      'CP437 (USA)',
      'CP850 (Multilingual)',
      'CP852 (Central European)',
      'CP858 (Multilingual with €)',
      'CP1252 (Windows Western)',
      'UTF-8',
    ]);
    expect(options('graphic-command')).toEqual(['Raster (GS v 0)', 'Graphics (GS ( L)', 'Column (ESC *)']);
  });

  it('a field changed changes the profile; an empty code table selects none', async () => {
    const s = await setup();
    await ionValue(s.field('print-mode'), 'text');
    await ionValue(s.field('encoding'), 'cp850');
    await ionValue(s.field('graphic-command'), 'column');
    await ionValue(s.field('code-table'), '2', 'ionInput');
    await ionValue(s.field('code-table'), '', 'ionInput');
    const text = { ...PROFILE, print_mode: 'text' };
    expect(s.profiles()).toEqual([
      text,
      { ...text, encoding: 'cp850' },
      { ...text, encoding: 'cp850', graphic_command: 'column' },
      { ...text, encoding: 'cp850', graphic_command: 'column', code_table: 2 },
      { ...text, encoding: 'cp850', graphic_command: 'column', code_table: null },
    ]);
  });

  it('a refusal of one of its fields unfolds it and is said at that field', async () => {
    const message = 'The code table goes from 0 to 255.';
    const s = await setup({ fieldErrors: { code_table: message } });
    expect(s.unfolded()).toBe(true);
    expect(prop(s.field('code-table'), 'errorText')).toBe(message);
    expect(s.field('code-table')?.classList.contains('ion-invalid')).toBe(true);
    const other = await setup({ fieldErrors: { name: 'Taken.' } });
    expect(other.unfolded()).toBe(false);
  });

  it('offers the lettered test of a saved printer, to whoever may print, and passes on the line chosen', async () => {
    const s = await setup();
    const probe = s.wrapper.findComponent(EncodingProbe);
    expect(probe.props('printer')).toEqual(TILL);
    const chosen = { ...TILL, print_mode: 'text', encoding: 'cp1252', code_table: 16 };
    probe.vm.$emit('chosen', chosen);
    expect(s.wrapper.emitted('chosen')).toEqual([[chosen]]);
    expect(s.find('printing-printer-save-first').exists()).toBe(false);
  });

  it('a printer not saved yet has no lettered test: it says to save it first', async () => {
    const s = await setup({ printer: null });
    expect(s.wrapper.findComponent(EncodingProbe).exists()).toBe(false);
    expect(s.find('printing-printer-save-first').text()).toBe('Save the printer to print the lettered test.');
  });

  it('whoever may not print is not offered the lettered test', async () => {
    const session = withMenu('printing', { ...ADMIN, permissions: ['printing.view_settings', 'printing.manage_settings'] });
    const s = await setup({ session });
    expect(s.wrapper.findComponent(EncodingProbe).exists()).toBe(false);
    expect(s.find('printing-printer-save-first').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es', printer: null });
    expect(s.find('printing-printer-advanced-summary').html()).toContain('>Avanzado</ion-label>');
    expect(s.find('printing-printer-save-first').text()).toBe('Guarda la impresora para imprimir la prueba por letras.');
  });
});
