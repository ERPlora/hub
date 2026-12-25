// The ticket settings (PRINTING-F06; WORKBOOK «Pantallas · Ajustes»): «Print receipt on checkout», «Open
// drawer on checkout», «Receipt copies» and, per role, its printer — «The first active one of this role» or
// one of its active printers —, the note that the receipt's texts are the till's (with the link when Sales
// is on) and «Save settings», which sends only what changed. A read that fails shows no values; whoever may
// not change them sees them blocked, without «Save settings».
import { resolveIcon, toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { ADMIN, click, errorFrame, flush, ionToggle, ionValue, mountPrinting } from '../__tests__/mount-printing';
import type { PrinterOut } from '../operations/printers';
import type { SettingsOut } from '../operations/settings';
import SettingsCard from './SettingsCard.vue';

const OP = 'printing.settings.get';
const PRINTERS = 'printing.printer.list';
const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];
const FACTORY: SettingsOut = {
  print_receipt_on_sale: true,
  open_drawer_on_sale: false,
  print_logo: true,
  any_device_prints_receipts: true,
  receipt_copies: 1,
  receipt_printer_id: null,
  kitchen_printer_id: null,
  bar_printer_id: null,
  label_printer_id: null,
  updated_at: null,
};
const printer = (id: string, name: string, usage: PrinterOut['usage']) => ({ id, name, usage, is_active: true }) as PrinterOut;
const ACTIVE = { rows: [printer('k1', 'Kitchen', 'kitchen'), printer('k2', 'Kitchen 2', 'kitchen'), printer('t1', 'Till', 'receipt')], total: 3, limit: 100, offset: 0 };

async function setup(editable = true, locale: 'en' | 'es' = 'en', apps = [{ label: 'sale', state: 'on' as const }]) {
  const m = await mountPrinting(SettingsCard, { props: { editable }, locale, session: { ...ADMIN, apps } });
  await m.live();
  const field = (key: string) => m.inDoc(`printing-setting-${key}`);
  return { ...m, field };
}

describe('SettingsCard', () => {
  it('says it is loading, then paints the business’s values and each role’s active printers', async () => {
    const s = await setup();
    expect(s.find('printing-settings-loading').text()).toBe('Loading settings…');
    expect(s.params(PRINTERS)).toEqual([{ limit: 100 }]);
    await s.result(OP, { ...FACTORY, kitchen_printer_id: 'k2' });
    await s.result(PRINTERS, ACTIVE);
    expect(s.find('printing-settings-heading').text()).toBe('Receipt settings');
    expect(prop(s.field('print_receipt_on_sale'), 'checked')).toBe(true);
    expect(prop(s.field('open_drawer_on_sale'), 'checked')).toBe(false);
    expect(prop(s.field('receipt_copies'), 'value')).toBe(1);
    expect(prop(s.field('kitchen_printer'), 'value')).toBe('k2');
    expect(prop(s.field('bar_printer'), 'value')).toBe('');
    const kitchen = [...(s.field('kitchen_printer')?.querySelectorAll('ion-select-option') ?? [])].map((o) => o.textContent?.trim());
    expect(kitchen).toEqual(['The first active one of this role', 'Kitchen', 'Kitchen 2']);
  });

  it('a role whose printer was switched off still names it, «(inactive)», and says where its paper goes meanwhile', async () => {
    const s = await setup();
    const off = (id: string, name: string, usage: PrinterOut['usage']) => ({ ...printer(id, name, usage), is_active: false });
    await s.result(OP, { ...FACTORY, kitchen_printer_id: 'k3' });
    await s.result(PRINTERS, { ...ACTIVE, rows: [...ACTIVE.rows, off('k3', 'Old kitchen', 'kitchen'), off('b1', 'Old bar', 'bar')], total: 5 });
    const options = (key: string) => [...(s.field(key)?.querySelectorAll('ion-select-option') ?? [])].map((o) => o.textContent?.trim());
    expect(prop(s.field('kitchen_printer'), 'value')).toBe('k3');
    expect(options('kitchen_printer')).toEqual(['The first active one of this role', 'Kitchen', 'Kitchen 2', 'Old kitchen (inactive)']);
    expect(options('bar_printer')).toEqual(['The first active one of this role']);
    expect(prop(s.field('kitchen_printer'), 'helperText')).toBe('It is inactive: meanwhile, it comes out of the first active one of this role.');
    expect(prop(s.field('bar_printer'), 'helperText')).toBeUndefined();
  });

  it('another printer for that role lifts the line; going back to the switched-off one is the saved choice, nothing to save', async () => {
    const s = await setup();
    await s.result(OP, { ...FACTORY, kitchen_printer_id: 'k3' });
    await s.result(PRINTERS, { ...ACTIVE, rows: [...ACTIVE.rows, { ...printer('k3', 'Old kitchen', 'kitchen'), is_active: false }], total: 4 });
    const save = () => prop(s.inDoc('printing-settings-save'), 'disabled');
    // Vue leaves a web component's text prop empty, not undefined, once it had one: Ionic paints no line for either.
    const line = () => prop(s.field('kitchen_printer'), 'helperText') || undefined;
    await ionValue(s.field('kitchen_printer'), 'k1');
    expect([line(), save()]).toEqual([undefined, false]);
    expect(s.field('kitchen_printer')?.querySelectorAll('ion-select-option')[3]?.textContent?.trim()).toBe('Old kitchen (inactive)');
    await ionValue(s.field('kitchen_printer'), 'k3');
    expect([line(), save()]).toEqual(['It is inactive: meanwhile, it comes out of the first active one of this role.', true]);
  });

  it('an inactive receipt printer says so before the receipt’s own line, in both languages', async () => {
    const off = { ...printer('t2', 'Old till', 'receipt'), is_active: false };
    const s = await setup();
    await s.result(OP, { ...FACTORY, receipt_printer_id: 't2' });
    await s.result(PRINTERS, { ...ACTIVE, rows: [...ACTIVE.rows, off], total: 4 });
    expect(prop(s.field('receipt_printer'), 'helperText')).toBe(
      'It is inactive: meanwhile, it comes out of the first active one of this role. From a device with its own receipt printer, the receipt comes out of its own.',
    );
    const es = await setup(true, 'es');
    await es.result(OP, { ...FACTORY, receipt_printer_id: 't2' });
    await es.result(PRINTERS, { ...ACTIVE, rows: [...ACTIVE.rows, off], total: 4 });
    expect(es.field('receipt_printer')?.querySelector('ion-select-option:last-child')?.textContent?.trim()).toBe('Old till (inactiva)');
    expect(prop(es.field('receipt_printer'), 'helperText')).toBe(
      'Está inactiva: mientras tanto, sale por la primera activa con esa función. Desde un dispositivo con su propia impresora de tiques, el tique sale por la suya.',
    );
  });

  it('«Save settings» sends only what changed; a role back to automatic is null', async () => {
    const s = await setup();
    await s.result(OP, { ...FACTORY, kitchen_printer_id: 'k2' });
    await s.result(PRINTERS, ACTIVE);
    expect(prop(s.inDoc('printing-settings-save'), 'disabled')).toBe(true);
    expect(prop(s.inDoc('printing-settings-save')?.querySelector('ion-icon[slot="start"]') ?? null, 'icon')).toBe(resolveIcon('lucide:save'));
    await ionToggle(s.field('open_drawer_on_sale'), true);
    await ionValue(s.field('receipt_copies'), 2);
    await ionValue(s.field('kitchen_printer'), '');
    await ionValue(s.field('receipt_printer'), 't1');
    s.answer(200, { ...FACTORY, open_drawer_on_sale: true, receipt_copies: 2, receipt_printer_id: 't1', updated_at: '2026-10-14T10:00:00Z' });
    await click(s.inDoc('printing-settings-save'));
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/printing/settings',
        query: {},
        body: { open_drawer_on_sale: true, receipt_copies: 2, kitchen_printer: null, receipt_printer: 't1' },
      },
    ]);
    expect(s.find('printing-settings-saved').text()).toBe('Settings saved.');
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('a refused save says so once, with the server’s words, under the role it names', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await s.result(PRINTERS, ACTIVE);
    await ionValue(s.field('kitchen_printer'), 'k1');
    s.answer(422, { error: { code: 'invalid_payload', message: 'That printer is inactive.', fields: { kitchen_printer: 'That printer is inactive.' } } });
    await click(s.inDoc('printing-settings-save'));
    expect(prop(s.field('kitchen_printer'), 'errorText')).toBe('That printer is inactive.');
    expect(s.inDoc('printing-settings-save-error')).toBeNull();
    expect(prop(s.field('bar_printer'), 'errorText')).toBeUndefined();
  });

  it('after a refused save, another printer for that role lifts its message; the next refusal says it again, never in the notice', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await s.result(PRINTERS, ACTIVE);
    s.answer(422, { error: { code: 'invalid_payload', message: 'That printer is inactive.', fields: { kitchen_printer: 'That printer is inactive.' } } });
    const says = () => [prop(s.field('kitchen_printer'), 'errorText') ?? '', s.inDoc('printing-settings-save-error') !== null];
    await ionValue(s.field('kitchen_printer'), 'k1');
    await click(s.inDoc('printing-settings-save'));
    expect(says()).toEqual(['That printer is inactive.', false]);
    await ionValue(s.field('kitchen_printer'), 'k2');
    expect(says()).toEqual(['', false]);
    await click(s.inDoc('printing-settings-save'));
    expect(says()).toEqual(['That printer is inactive.', false]);
  });

  it('a failure the server did not word says the card’s sentence, never the server’s', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await ionToggle(s.field('open_drawer_on_sale'), true);
    s.answer(500, { error: { code: 'internal_error', message: 'Internal server error: boom' } });
    await click(s.inDoc('printing-settings-save'));
    expect(s.find('printing-settings-save-error').text()).toContain('Could not save the settings.');
    expect(s.find('printing-settings-save-error').text()).not.toContain('boom');
  });

  it('the receipt’s texts are the till’s: the note, and the link while Sales is on', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    expect(s.find('printing-settings-receipt-text').text()).toContain('The receipt header and footer are part of your till settings, where the receipt is printed from.');
    expect(s.find('printing-settings-receipt-link').attributes('href')).toBe('/sale/settings');
    const off = await setup(true, 'en', []);
    await off.result(OP, FACTORY);
    expect(off.find('printing-settings-receipt-link').exists()).toBe(false);
  });

  it('under «Receipt» it says that a device with its own receipt printer prints there; the other roles say nothing', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    expect(prop(s.field('receipt_printer'), 'helperText')).toBe('From a device with its own receipt printer, the receipt comes out of its own.');
    expect(prop(s.field('kitchen_printer'), 'helperText')).toBeUndefined();
    const es = await setup(true, 'es');
    await es.result(OP, FACTORY);
    expect(prop(es.field('receipt_printer'), 'helperText')).toBe('Desde un dispositivo con su propia impresora de tiques, el tique sale por la suya.');
  });

  it('a failed read shows no values and offers to retry', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.find('printing-settings-load-error').text()).toContain('Could not load the settings.');
    expect(s.field('print_receipt_on_sale')).toBeNull();
  });

  it('without the permission the values are blocked and there is no «Save settings»', async () => {
    const s = await setup(false);
    await s.result(OP, FACTORY);
    expect(prop(s.field('print_receipt_on_sale'), 'disabled')).toBe(true);
    expect(prop(s.field('kitchen_printer'), 'disabled')).toBe(true);
    expect(s.inDoc('printing-settings-save')).toBeNull();
    expect(s.find('printing-settings-read-only').text()).toContain('You do not have permission');
  });

  it('«Print the logo» comes on, says where it prints and where the logo is uploaded, and saves when turned off', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    expect(s.find('printing-settings-label-print_logo').text()).toBe('Print the logo');
    expect(s.find('printing-settings-hint-print_logo').text()).toBe(
      'On the receipt, the table bill and the invoice; never on the kitchen orders. The logo is uploaded in Settings › Business.',
    );
    expect(prop(s.field('print_logo'), 'checked')).toBe(true);
    await ionToggle(s.field('print_logo'), false);
    s.answer(200, { ...FACTORY, print_logo: false });
    await click(s.inDoc('printing-settings-save'));
    expect(s.sent().at(-1)?.body).toEqual({ print_logo: false });
  });

  it('«Devices without their own printer can print the bill and the receipt» comes on, says what off does, and saves when turned off', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    expect(s.find('printing-settings-label-any_device_prints_receipts').text()).toBe(
      'Devices without their own printer can print the bill and the receipt',
    );
    expect(s.find('printing-settings-hint-any_device_prints_receipts').text()).toBe(
      'Off, only a device set up with its own receipt printer prints them. Kitchen orders always print.',
    );
    expect(prop(s.field('any_device_prints_receipts'), 'checked')).toBe(true);
    await ionToggle(s.field('any_device_prints_receipts'), false);
    s.answer(200, { ...FACTORY, any_device_prints_receipts: false });
    await click(s.inDoc('printing-settings-save'));
    expect(s.sent().at(-1)?.body).toEqual({ any_device_prints_receipts: false });
  });

  it('speaks Spanish', async () => {
    const s = await setup(true, 'es');
    await s.result(OP, FACTORY);
    expect(s.find('printing-settings-label-print_receipt_on_sale').text()).toBe('Imprimir tique al cobrar');
    expect(s.find('printing-settings-label-print_logo').text()).toBe('Imprimir el logo');
    expect(s.find('printing-settings-hint-print_logo').text()).toBe(
      'En el tique, la cuenta de la mesa y la factura; nunca en las comandas. El logo se sube en Ajustes › Negocio.',
    );
    expect(s.find('printing-settings-label-any_device_prints_receipts').text()).toBe(
      'Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique',
    );
    expect(s.find('printing-settings-hint-any_device_prints_receipts').text()).toBe(
      'Apagado, solo los imprime un dispositivo dado de alta con su propia impresora de tiques. La comanda sale siempre.',
    );
    expect(s.inDoc('printing-settings-save')?.textContent?.trim()).toBe('Guardar ajustes');
  });

  // hub#914: only what was sent is saved; what was changed while the save was on its way stays, still to send.
  it('a change made while «Save settings» is on its way stays, and the next save sends only it', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await s.result(PRINTERS, ACTIVE);
    let release: (answer: Response) => void = () => {};
    s.net.onApi(() => new Promise<Response>((resolve) => (release = resolve)));
    await ionToggle(s.field('open_drawer_on_sale'), true);
    await click(s.inDoc('printing-settings-save'));
    await ionValue(s.field('receipt_copies'), 3);
    release(Response.json({ ...FACTORY, open_drawer_on_sale: true }));
    await flush();
    await flush();
    const save = s.inDoc('printing-settings-save');
    expect([prop(s.field('open_drawer_on_sale'), 'checked'), prop(s.field('receipt_copies'), 'value'), prop(save, 'disabled')]).toEqual([true, 3, false]);
    expect(s.inDoc('printing-settings-saved')).toBeNull();
    // What was sent is the server's now: someone else's change repaints it; the copies stay as typed.
    await s.result(OP, { ...FACTORY, open_drawer_on_sale: false }, {}, 2);
    expect([prop(s.field('open_drawer_on_sale'), 'checked'), prop(s.field('receipt_copies'), 'value')]).toEqual([false, 3]);
    s.answer(200, { ...FACTORY, receipt_copies: 3 });
    await click(save);
    expect(s.sent().map((call) => call.body)).toEqual([{ open_drawer_on_sale: true }, { receipt_copies: 3 }]);
  });
});
