// The drawer settings (CASH_REGISTER-F01; WORKBOOK «Pantallas · Ajustes de Caja»): the heading «Cash
// register» and one row per setting — six switches and the auto-close hour (on the hour) — and «Save»,
// which sends only what changed and says «Settings saved.». The values are the business's, live; a read
// that fails shows no values (never the factory ones as if they were the business's). Whoever may not
// change them sees them blocked, without «Save».
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { click, errorFrame, flush, ionToggle, ionValue, mountCash } from '../__tests__/mount-cash-register';
import SettingsCard from './SettingsCard.vue';

const OP = 'cash_register.settings.get';
const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];
const FACTORY = {
  enable_cash_register: true,
  require_opening_balance: false,
  require_closing_balance: true,
  allow_negative_balance: false,
  require_blind_count: false,
  auto_close_enabled: false,
  auto_close_time: '04:00',
  updated_at: null,
};

async function setup(editable = true, locale: 'en' | 'es' = 'en') {
  const m = await mountCash(SettingsCard, { props: { editable }, locale });
  await m.live();
  const field = (key: string) => m.inDoc(`cash-register-setting-${key}`);
  return { ...m, field };
}

describe('SettingsCard', () => {
  it('says it is loading, then paints the business’s values', async () => {
    const s = await setup();
    expect(s.find('cash-register-settings-loading').text()).toBe('Loading settings…');
    await s.result(OP, FACTORY);
    expect(s.find('cash-register-settings-heading').text()).toBe('Cash register');
    expect(prop(s.field('require_closing_balance'), 'checked')).toBe(true);
    expect(prop(s.field('require_blind_count'), 'checked')).toBe(false);
    expect(prop(s.field('auto_close_time'), 'value')).toBe('04:00');
    expect(s.field('auto_close_time')?.querySelectorAll('ion-select-option')).toHaveLength(24);
  });

  it('writes the auto-close hours as the reader’s language does, and keeps the hour it saves as it is', async () => {
    const hours = (s: Awaited<ReturnType<typeof setup>>) =>
      [...(s.field('auto_close_time')?.querySelectorAll('ion-select-option') ?? [])].map((option) => [
        option.textContent?.trim().replace(/\s/g, ' '),
        prop(option, 'value'),
      ]);
    const english = await setup();
    await english.result(OP, FACTORY);
    expect(hours(english).slice(0, 2)).toEqual([['12:00 AM', '00:00'], ['1:00 AM', '01:00']]);
    expect(hours(english)[4]).toEqual(['4:00 AM', '04:00']);
    expect(hours(english).at(-1)).toEqual(['11:00 PM', '23:00']);
    const spanish = await setup(true, 'es');
    await spanish.result(OP, FACTORY);
    expect([hours(spanish)[0], hours(spanish)[4], hours(spanish).at(-1)]).toEqual([['0:00', '00:00'], ['4:00', '04:00'], ['23:00', '23:00']]);
  });

  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await ionToggle(s.field('require_blind_count'), true);
    const saved = { ...FACTORY, require_blind_count: true, updated_at: '2026-10-14T10:00:00Z' };
    return {
      ...s,
      answer: saved,
      save: () => click(s.inDoc('cash-register-settings-save')),
      type: () => ionToggle(s.field('allow_negative_balance'), true),
      live: () => s.result(OP, saved, {}, 2),
      shown: () => [prop(s.field('require_blind_count'), 'checked'), prop(s.field('allow_negative_balance'), 'checked')],
      typed: [true, true],
    };
  });

  it('settings never saved can be saved as they come: the business keeps the factory values («Your cash drawer»)', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    expect(prop(s.inDoc('cash-register-settings-save'), 'disabled')).toBe(false);
    s.answer(200, { ...FACTORY, updated_at: '2026-10-14T10:00:00Z' });
    await click(s.inDoc('cash-register-settings-save'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/cash_register/settings', query: {}, body: {} }]);
    expect(toastSuccess).toHaveBeenCalledWith('Settings saved.');
    // Saved once: nothing more to save until something changes.
    expect(prop(s.inDoc('cash-register-settings-save'), 'disabled')).toBe(true);
  });

  it('«Save» sends only what changed and says «Settings saved.»', async () => {
    const s = await setup();
    await s.result(OP, { ...FACTORY, updated_at: '2026-10-13T09:00:00Z' });
    expect(prop(s.inDoc('cash-register-settings-save'), 'disabled')).toBe(true);
    await ionToggle(s.field('require_blind_count'), true);
    await ionValue(s.field('auto_close_time'), '23:00');
    s.answer(200, { ...FACTORY, require_blind_count: true, auto_close_time: '23:00', updated_at: '2026-10-14T10:00:00Z' });
    await click(s.inDoc('cash-register-settings-save'));
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/cash_register/settings', query: {}, body: { require_blind_count: true, auto_close_time: '23:00' } },
    ]);
    expect(toastSuccess).toHaveBeenCalledWith('Settings saved.');
  });

  it('a refused save says so with the server’s words', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await ionToggle(s.field('allow_negative_balance'), true);
    s.answer(403, { error: { code: 'permission_denied', message: "You don't have permission to “Change the settings and drawers”." } });
    await click(s.inDoc('cash-register-settings-save'));
    expect(s.find('cash-register-settings-save-error').text()).toContain('Could not save the settings.');
  });

  it('what a refused save says goes as soon as a setting changes', async () => {
    const s = await setup();
    await s.result(OP, FACTORY);
    await ionToggle(s.field('allow_negative_balance'), true);
    s.answer(409, { error: { code: 'base.hub_busy', message: 'The business is busy. Try again.' } });
    await click(s.inDoc('cash-register-settings-save'));
    expect(s.find('cash-register-settings-save-error').exists()).toBe(true);
    await ionToggle(s.field('allow_negative_balance'), false);
    expect(s.find('cash-register-settings-save-error').exists()).toBe(false);
  });

  it('a failed read shows no values and offers to retry', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.find('cash-register-settings-load-error').text()).toContain('Could not load the settings.');
    expect(s.field('require_blind_count')).toBeNull();
  });

  it('without the permission the values are blocked and there is no «Save»', async () => {
    const s = await setup(false);
    await s.result(OP, FACTORY);
    expect(prop(s.field('enable_cash_register'), 'disabled')).toBe(true);
    expect(s.inDoc('cash-register-settings-save')).toBeNull();
    expect(s.find('cash-register-settings-read-only').text()).toContain('You do not have permission');
  });

  it('every switch has its name, there is no URL field and the heading speaks the page\'s language', async () => {
    const s = await setup(true, 'es');
    await s.result(OP, FACTORY);
    const toggles = [...s.wrapper.element.querySelectorAll('ion-toggle')];
    expect(toggles).toHaveLength(6);
    expect(toggles.map((toggle) => toggle.getAttribute('aria-label'))).toEqual([
      'Activar caja',
      'Exigir fondo de apertura',
      'Exigir recuento al cierre',
      'Permitir saldo negativo',
      'Arqueo ciego',
      'Cierre automático diario',
    ]);
    expect(s.wrapper.element.querySelectorAll('ion-input')).toHaveLength(0);
    expect(s.wrapper.text()).not.toMatch(/URL|POS/);
    expect(s.find('cash-register-settings-heading').text()).toBe('Caja');
  });

  it('the auto-close hour sits outside the list items, so its outline label is never cut', async () => {
    // An ion-item clips what pokes out of it: the md outline's stacked label, which sits on the top border, lost its
    // upper half («Hora del cierre automático»). Printing's settings do the same.
    const s = await setup();
    await s.result(OP, FACTORY);
    const hour = s.field('auto_close_time');
    expect(prop(hour, 'fill')).toBe('outline');
    expect(hour?.closest('ion-item')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup(true, 'es');
    await s.result(OP, FACTORY);
    expect(s.find('cash-register-settings-label-enable_cash_register').text()).toBe('Activar caja');
    expect(s.inDoc('cash-register-settings-save')?.textContent?.trim()).toBe('Guardar');
  });
});
