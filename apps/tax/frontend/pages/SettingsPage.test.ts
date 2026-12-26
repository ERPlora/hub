// Taxes → Settings (TAX-F11; the WORKBOOK's «Ajustes»): «Your business's tax region» with the
// business's country (read only: it is the one of its ERPlora account) and «Tax region» — «Whole country
// (VAT)», «Canary Islands (IGIC)», «Ceuta (IPSI)» or «Melilla (IPSI)» —, and «Save» → «Tax region saved.».
// The values are the business's (`tax.settings.get`, live): «Loading the tax settings…» first; a failed load
// says so with «Retry» and shows no region as the business's. Whoever only views taxes reads it, locked.
import { InlineFeedback } from '@erplora/ui/components';
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { EMPLOYEE, errorFrame, flush, type MountOptions, mountTax } from '../__tests__/mount-tax';
import SettingsPage from './SettingsPage.vue';

const toasts = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastSuccess: toasts.success,
}));

afterEach(() => toasts.success.mockReset());

const OP = 'tax.settings.get';
const REGIONS = ['ES-CN', 'ES-CE', 'ES-ML'];
const SETTINGS = { country_code: 'ES', region_code: null, regions: REGIONS, updated_at: null };

type Control = HTMLElement & { value?: unknown; disabled?: boolean; errorText?: string };

async function setup(options: MountOptions = {}) {
  const m = await mountTax(SettingsPage, { path: '/tax/settings', ...options });
  const call = await m.live();
  const select = () => m.wrapper.findComponent(IonSelect);
  const show = (data: unknown, rev?: number) => m.result(OP, data, {}, rev);
  async function choose(region: string) {
    await select().vm.$emit('update:modelValue', region);
    await flush();
  }
  async function save() {
    // ion-button submits its form in a browser; happy-dom has no form association for it.
    await m.find('tax-settings-form').trigger('submit');
    await flush();
    await flush();
  }
  return { ...m, call, select, show, choose, save };
}

describe('SettingsPage', () => {
  it('is the Taxes page on its Settings tab, following tax.settings.get, «Loading the tax settings…» first', async () => {
    const s = await setup();
    const app = s.wrapper.findComponent(AppPage);
    expect(app.props('title')).toBe('Taxes');
    expect((app.props('tabs') as Array<{ id: string }>).at(-1)!.id).toBe('settings');
    expect(s.params(OP)).toEqual([{}]);
    expect(s.find('tax-settings-loading').text()).toBe('Loading the tax settings…');
    expect(s.find('tax-settings-form').exists()).toBe(false);
  });

  it('paints the country read only and the region picker with the territories of the country', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    expect(s.wrapper.get('[data-testid="tax-settings-form"] h2').text()).toBe("Your business's tax region");
    expect(s.find('tax-settings-country').text()).toContain('Spain');
    expect(s.find('tax-settings-country-help').text()).toBe('It is the country of your ERPlora account.');
    const select = s.select();
    expect([select.props('label'), select.props('modelValue'), select.props('interface'), select.attributes('mode'), select.props('fill')]).toEqual([
      'Tax region',
      '',
      'popover',
      'md',
      'outline',
    ]);
    expect(s.wrapper.findAllComponents(IonSelectOption).map((o) => [o.props('value'), o.text()])).toEqual([
      ['', 'Whole country (VAT)'],
      ['ES-CN', 'Canary Islands (IGIC)'],
      ['ES-CE', 'Ceuta (IPSI)'],
      ['ES-ML', 'Melilla (IPSI)'],
    ]);
    expect(s.find('tax-settings-region-help').text()).toContain('create one per category in Rules');
  });

  it('in a country without tax territories (hub#996), only the whole country, and the help says so', async () => {
    const s = await setup();
    await s.show({ country_code: 'PT', region_code: null, regions: [], updated_at: null });
    expect(s.find('tax-settings-country').text()).toContain('Portugal');
    expect(s.wrapper.findAllComponents(IonSelectOption).map((o) => [o.props('value'), o.text()])).toEqual([['', 'Whole country (VAT)']]);
    expect(s.find('tax-settings-region-help').text()).toBe(
      'Portugal has no tax territories of its own: each category is charged with the rule of the whole country, which you create in Rules.',
    );
  });

  it('says it in Spanish too', async () => {
    const s = await setup({ locale: 'es' });
    await s.show({ country_code: 'PT', region_code: null, regions: [], updated_at: null });
    expect(s.find('tax-settings-region-help').text()).toBe(
      'Portugal no tiene territorios con impuestos propios: cada categoría se cobra con la regla de todo el país, que se crea en Reglas.',
    );
  });

  it('«Save» keeps the region chosen and says «Tax region saved.»; the whole country sends none', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    expect((s.find('tax-settings-save').element as Control).disabled).toBe(true);
    s.answer(200, { ...SETTINGS, region_code: 'ES-CN', updated_at: '2026-10-17T10:00:00Z' });
    await s.choose('ES-CN');
    expect((s.find('tax-settings-save').element as Control).disabled).toBe(false);
    await s.save();
    expect(s.sent().filter((c) => c.path === '/api/tax/settings')).toEqual([
      { method: 'POST', path: '/api/tax/settings', query: {}, body: { region_code: 'ES-CN' } },
    ]);
    expect(toasts.success).toHaveBeenCalledWith('Tax region saved.');
    await s.show({ ...SETTINGS, region_code: 'ES-CN' }, 2);
    s.answer(200, SETTINGS);
    await s.choose('');
    await s.save();
    expect(s.sent().filter((c) => c.path === '/api/tax/settings').at(-1)!.body).toEqual({ region_code: null });
  });

  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await setup();
    await s.show(SETTINGS);
    await s.choose('ES-CN');
    const saved = { ...SETTINGS, region_code: 'ES-CN' };
    return {
      ...s,
      answer: saved,
      save: s.save,
      type: () => s.choose('ES-CE'),
      live: () => s.show(saved, 2),
      shown: () => s.select().props('modelValue'),
      typed: 'ES-CE',
    };
  });

  it('a refused save says «The tax region could not be saved.» and paints the message under the picker', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    s.answer(422, {
      error: { code: 'tax.region_not_available', message: 'This region has no taxes of its own.', fields: { region_code: 'This region has no taxes of its own.' } },
    });
    await s.choose('ES-ML');
    await s.save();
    expect((s.select().element as Control).errorText).toBe('This region has no taxes of its own.');
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'tax-settings-save-error')!;
    expect(banner.text()).toContain('The tax region could not be saved.');
    expect(toasts.success).not.toHaveBeenCalled();
    // Another region chosen, the reason and the notice go at once, before «Save» (hub#3322).
    s.select().element.dispatchEvent(new CustomEvent('ionChange', { bubbles: true }));
    await s.choose('ES-CN');
    expect([(s.select().element as Control).errorText || '', s.find('tax-settings-save-error').exists()]).toEqual(['', false]);
  });

  it('a new result does not overwrite what is being chosen; untouched it follows the server', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    await s.show({ ...SETTINGS, region_code: 'ES-CE' }, 2);
    expect(s.select().props('modelValue')).toBe('ES-CE');
    await s.choose('ES-CN');
    await s.show({ ...SETTINGS, region_code: 'ES-ML' }, 3);
    expect(s.select().props('modelValue')).toBe('ES-CN');
  });

  it('a failed load says so with Retry and shows no region as the business\'s', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.find('tax-settings-load-error').text()).toContain('The tax settings could not be loaded.');
    expect(s.find('tax-settings-retry').exists()).toBe(true);
    expect(s.find('tax-settings-form').exists()).toBe(false);
  });

  it('whoever only views taxes reads the region, locked, and is told why', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show({ ...SETTINGS, region_code: 'ES-CN' });
    expect(s.select().props('modelValue')).toBe('ES-CN');
    expect((s.select().element as Control).disabled).toBe(true);
    expect(s.find('tax-settings-read-only').text()).toBe('You can see the tax region but not change it.');
    expect(s.find('tax-settings-save').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(SETTINGS);
    expect(s.wrapper.get('[data-testid="tax-settings-form"] h2').text()).toBe('Territorio fiscal del negocio');
    expect(s.find('tax-settings-country').text()).toContain('España');
    expect(s.wrapper.findAllComponents(IonSelectOption).map((o) => o.text())).toEqual([
      'Todo el país (IVA)',
      'Canarias (IGIC)',
      'Ceuta (IPSI)',
      'Melilla (IPSI)',
    ]);
  });
});

describe('SettingsPage (TAX-F11): left with a region discarded', () => {
  // Opened from «My apps» over the settings, the screen is still Taxes › Settings: its address does not change.
  itReleasesOnLeave(async () => {
    const s = await setup();
    await s.show(SETTINGS);
    return { ...s, change: () => s.choose('ES-CN'), shown: () => s.select().props('modelValue') };
  });

  it('a refused region discarded on the way out opens again as saved, without its reason', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    s.answer(422, { error: { code: 'tax.region_not_available', message: 'No taxes of its own.', fields: { region_code: 'No taxes of its own.' } } });
    await s.choose('ES-ML');
    await s.save();
    await s.router.push('/customer/customers');
    pageLeft(s.wrapper);
    await s.router.push('/tax/settings');
    pageEnters(s.wrapper);
    await flush();
    expect([s.select().props('modelValue'), (s.select().element as Control).errorText || '', s.find('tax-settings-save-error').exists()]).toEqual(['', '', false]);
  });

  it('a region on its way as the page is left is kept: opened again, it shows it saved', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    let saved!: (response: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (saved = resolve)));
    await s.choose('ES-CN');
    await s.save();
    await s.router.push('/customer/customers');
    pageLeft(s.wrapper);
    saved(Response.json({ ...SETTINGS, region_code: 'ES-CN' }));
    await flush();
    await s.router.push('/tax/settings');
    pageEnters(s.wrapper);
    await flush();
    expect([s.select().props('modelValue'), unsavedOn(s.wrapper.findComponent(AppPage).element)]).toEqual(['ES-CN', false]);
  });
});
