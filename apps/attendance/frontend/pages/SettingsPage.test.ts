// Time clock → Settings (WORKBOOK «Pantallas · Ajustes»; ATTENDANCE-F04), the old `erp-attendance-settings`:
// «Require location when clocking in from a personal device», «Allowed radius», «Workplace location»
// (Latitude, Longitude and «Use my current location») and «Flag for review after (hours)». A manager
// saves only what changed; everyone else reads them with «Only a manager or an administrator can change
// these settings.». What the screen can judge it judges before sending and, like the server's 422, points
// at under its field.
import { describe, expect, it, vi } from 'vitest';

import { resolveIcon } from '../../../../packages/ui/src/shell/icons';
import { EMPLOYEE, click, flush, ionChecked, ionValue, mountAttendance, settle } from '../__tests__/mount-attendance';
import { between, pressEnter, refusalMarks } from '../../../../base/frontend/__tests__/settings-form';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/attendance';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import SettingsPage from './SettingsPage.vue';

const geo = vi.hoisted(() => ({ getPosition: vi.fn() }));
vi.mock('../lib/geo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/geo')>()),
  getPosition: geo.getPosition,
}));

type Control = HTMLElement & { value?: unknown; checked?: boolean; disabled?: boolean; errorText?: string; label?: string; type?: string; inputmode?: string };

const DEFAULTS: SettingsOut = {
  require_location: false,
  geofence_radius_m: 100,
  workplace_lat: null,
  workplace_lng: null,
  auto_close_after_hours: 12,
  workplace_set: false,
  saved: false,
  updated_at: null,
};

async function setup(options: { session?: typeof EMPLOYEE; locale?: 'en' | 'es'; data?: SettingsOut | null } = {}) {
  const m = await mountAttendance(SettingsPage, { path: '/attendance/settings', session: options.session, locale: options.locale });
  await m.live();
  if (options.data !== null) await m.result('attendance.settings.get', options.data ?? DEFAULTS);
  const field = (name: string) => m.find(`attendance-settings-${name}`).element as Control;
  return { ...m, field };
}

describe('SettingsPage (ATTENDANCE-F04)', () => {
  it('says it is loading until the settings arrive', async () => {
    const s = await setup({ data: null });
    expect(s.find('attendance-settings-loading').exists()).toBe(true);
  });

  it('paints the values, the defaults until the business saves', async () => {
    const s = await setup();
    expect(s.field('require_location').checked).toBe(false);
    expect(s.field('geofence_radius_m').value).toBe('100');
    expect([s.field('workplace_lat').value, s.field('workplace_lng').value]).toEqual(['', '']);
    expect(s.field('auto_close_after_hours').value).toBe('12');
    expect(s.find('attendance-settings-geofence_radius_m').findAll('ion-select-option').map((o) => o.text())).toEqual([
      '50 m',
      '100 m',
      '250 m',
      '500 m',
      '1000 m',
    ]);
    expect(s.find('attendance-settings-read-only').exists()).toBe(false);
  });

  // As every settings page and FormModal (hub#897): what a save says is said where the person tapped «Save»; and Enter in
  // a field submits the form (Ionic puts a hidden submit button in it), the same save.
  it('saves only what changed and says so right above «Save»; Enter in a field saves too', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/settings': [200, { ...DEFAULTS, auto_close_after_hours: 10, saved: true }] });
    await ionValue(s.field('auto_close_after_hours'), '10', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/attendance/settings', query: {}, body: { auto_close_after_hours: 10 } }]);
    expect(s.find('attendance-settings-saved').text()).toContain('Settings saved.');
    expect(between(s.field('auto_close_after_hours'), s.find('attendance-settings-saved').element, s.field('save'))).toBe(true);
    await ionValue(s.field('auto_close_after_hours'), '8', 'ionInput');
    await pressEnter(s.find('attendance-settings-form').element);
    expect(s.sent().at(-1)?.body).toEqual({ auto_close_after_hours: 8 });
  });

  // ATTENDANCE-F03: the location is asked only of a personal device, which an administrator marks as such on
  // the device itself (BASE-F62, «Settings › This device»): the screen says where.
  it('turns «Require location» on, and says it applies to the devices marked personal', async () => {
    const s = await setup();
    expect(s.field('require_location').disabled).toBe(false);
    expect(s.find('attendance-settings-location-devices').text()).toBe(
      'Only a device marked as personal is asked for its location; the counter POS never is. Each device is marked shared or personal on the device itself, in Settings › This device.',
    );
    s.answerBy({ '/api/attendance/settings': [200, { ...DEFAULTS, require_location: true, saved: true }] });
    await ionChecked(s.field('require_location'), true);
    await click(s.field('save'));
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/attendance/settings', query: {}, body: { require_location: true } }]);
  });

  it('says where a device is marked personal in Spanish too', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.find('attendance-settings-location-devices').text()).toBe(
      'Solo se pide la ubicación a un dispositivo marcado como personal; al TPV del mostrador, nunca. Cada dispositivo se marca como compartido o personal desde él mismo, en Ajustes › Este dispositivo.',
    );
  });

  it('saves the radius and the workplace', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/settings': [200, DEFAULTS] });
    await ionValue(s.field('geofence_radius_m'), '250');
    await ionValue(s.field('workplace_lat'), '40.4168', 'ionInput');
    await ionValue(s.field('workplace_lng'), '-3.7038', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.sent()[0].body).toEqual({ geofence_radius_m: 250, workplace_lat: 40.4168, workplace_lng: -3.7038 });
  });

  it('in Spanish, the workplace is written and read with the comma: «40,4155» and «-3,7074» are sent as they are, never refused', async () => {
    const s = await setup({ locale: 'es', data: { ...DEFAULTS, workplace_lat: 40.4, workplace_lng: -3.7, workplace_set: true } });
    expect([s.field('workplace_lat').value, s.field('workplace_lng').value]).toEqual(['40,4', '-3,7']);
    expect([s.field('workplace_lat').type, s.field('workplace_lat').inputmode]).toEqual(['text', 'decimal']);
    s.answerBy({ '/api/attendance/settings': [200, DEFAULTS] });
    await ionValue(s.field('workplace_lat'), '40,4155', 'ionInput');
    await ionValue(s.field('workplace_lng'), '-3,7074', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.sent().map((call) => call.body)).toEqual([{ workplace_lat: 40.4155, workplace_lng: -3.7074 }]);
  });

  // An iPhone's decimal keyboard has no minus, and almost all of Spain lies west of Greenwich (Madrid, «-3,7038»).
  it('each coordinate has a ± button that changes its sign, as an iPhone’s decimal keyboard has no minus', async () => {
    const s = await setup({ locale: 'es' });
    const signs = ['workplace_lat-sign', 'workplace_lng-sign'];
    expect(signs.map((name) => s.find(`attendance-settings-${name}`).exists())).toEqual([true, true]);
    s.answerBy({ '/api/attendance/settings': [200, DEFAULTS] });
    await ionValue(s.field('workplace_lat'), '33,8688', 'ionInput');
    await click(s.field('workplace_lat-sign'));
    await ionValue(s.field('workplace_lng'), '3,7038', 'ionInput');
    await click(s.field('workplace_lng-sign'));
    expect([s.field('workplace_lat').value, s.field('workplace_lng').value]).toEqual(['-33,8688', '-3,7038']);
    await click(s.field('save'));
    await settle();
    expect(s.sent().map((call) => call.body)).toEqual([{ workplace_lat: -33.8688, workplace_lng: -3.7038 }]);
  });

  // The workplace is one place: changing either coordinate sends both, and emptying them sends none.
  it.each([
    [{ workplace_lat: '40.5' }, { workplace_lat: 40.5, workplace_lng: -3.7 }],
    [{ workplace_lat: '', workplace_lng: '' }, { workplace_lat: null, workplace_lng: null }],
  ])('typing %o sends the workplace whole: %o', async (typed, body) => {
    const s = await setup({ data: { ...DEFAULTS, workplace_lat: 40.4, workplace_lng: -3.7, workplace_set: true } });
    s.answerBy({ '/api/attendance/settings': [200, DEFAULTS] });
    for (const [key, value] of Object.entries(typed)) await ionValue(s.field(key), value, 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.sent().map((call) => call.body)).toEqual([body]);
  });

  it('a business that asks for the location without a workplace is told', async () => {
    const s = await setup({ data: { ...DEFAULTS, require_location: true } });
    expect(s.field('require_location').checked).toBe(true);
    expect(s.find('attendance-settings-workplace-missing').text()).toContain('Set the workplace location');
  });

  it('«Use my current location» fills the workplace and tells the accuracy', async () => {
    geo.getPosition.mockResolvedValueOnce({ lat: 40.41681234567, lng: -3.70381234567, accuracy_m: 12.4 });
    const s = await setup();
    await click(s.field('use-location'));
    await settle();
    expect([s.field('workplace_lat').value, s.field('workplace_lng').value]).toEqual(['40.416812', '-3.703812']);
    expect(s.find('attendance-settings-accuracy').text()).toContain('±12 m');
  });

  // The notice goes where the person tapped, under «Use my current location»: on a phone that button sits below
  // the fold, and the banner up top (which keeps the save's errors) went unseen.
  it('a denied location says so under «Use my current location», keeps what was typed, and goes once a coordinate is typed', async () => {
    const { GeoError } = await import('../lib/geo');
    geo.getPosition.mockRejectedValueOnce(new GeoError('denied'));
    const s = await setup();
    await click(s.field('use-location'));
    await settle();
    const notice = s.find('attendance-settings-location-error');
    expect(notice.text()).toBe('Location access is denied. Allow location in this browser to read the workplace position, or type the coordinates.');
    expect(s.field('use-location').closest('section')?.contains(notice.element)).toBe(true);
    expect(s.find('attendance-settings-save-error').exists()).toBe(false);
    await ionValue(s.field('workplace_lat'), '40.4', 'ionInput');
    expect(s.find('attendance-settings-location-error').exists()).toBe(false);
  });

  it('a new tap on «Use my current location» lifts the last notice', async () => {
    const { GeoError } = await import('../lib/geo');
    geo.getPosition.mockRejectedValueOnce(new GeoError('denied')).mockResolvedValueOnce({ lat: 40.4, lng: -3.7, accuracy_m: 8 });
    const s = await setup();
    await click(s.field('use-location'));
    await settle();
    expect(s.find('attendance-settings-location-error').exists()).toBe(true);
    await click(s.field('use-location'));
    await settle();
    expect(s.find('attendance-settings-location-error').exists()).toBe(false);
    expect(s.find('attendance-settings-accuracy').text()).toContain('±8 m');
  });

  // The installed app (Android, Windows) has no browser bar: there a denied location is allowed again in the
  // device's settings (as the till's «Speak» key, SALE-F01). Tauri does not run here: its bridge is simulated.
  it('a denied location inside the installed app points to the device settings', async () => {
    const { GeoError } = await import('../lib/geo');
    const win = window as unknown as { __TAURI__?: unknown };
    const noticeOf = async (locale: 'en' | 'es', code: 'denied' | 'unavailable' = 'denied') => {
      geo.getPosition.mockRejectedValueOnce(new GeoError(code));
      const s = await setup({ locale });
      await ionValue(s.field('workplace_lat'), '40.4', 'ionInput');
      await click(s.field('use-location'));
      await settle();
      expect(s.field('workplace_lat').value).toBe('40.4');
      const notice = s.find('attendance-settings-location-error').text();
      s.wrapper.unmount();
      return notice;
    };
    win.__TAURI__ = { core: { invoke: vi.fn(async () => null) } };
    try {
      expect(await noticeOf('en')).toBe(
        'Location access is denied. Allow location in your device settings to read the workplace position, or type the coordinates.',
      );
      expect(await noticeOf('es')).toBe(
        'El acceso a la ubicación está denegado. Permite la ubicación en los ajustes del dispositivo para leer la posición del lugar de trabajo o escribe las coordenadas.',
      );
      // Only the denial changes: a position that cannot be read says so as anywhere.
      expect(await noticeOf('en', 'unavailable')).toBe('Your position could not be determined. Move to an open area and try again.');
    } finally {
      delete win.__TAURI__;
    }
    expect(await noticeOf('es')).toBe(
      'El acceso a la ubicación está denegado. Permite la ubicación en este navegador para leer la posición del lugar de trabajo o escribe las coordenadas.',
    );
  });

  // WORKBOOK ATTENDANCE-F04 «Si falla»: what is wrong is pointed at in its own field, not in a banner.
  it.each([
    [{ workplace_lat: '40.4' }, 'workplace_lng', 'Fill in both latitude and longitude, or leave both empty.'],
    [{ workplace_lng: '-3.7' }, 'workplace_lat', 'Fill in both latitude and longitude, or leave both empty.'],
    [{ workplace_lat: '95', workplace_lng: '0' }, 'workplace_lat', 'Latitude must be a number between -90 and 90.'],
    [{ workplace_lat: '0', workplace_lng: '200' }, 'workplace_lng', 'Longitude must be a number between -180 and 180.'],
    [{ auto_close_after_hours: '0' }, 'auto_close_after_hours', 'Enter a whole number of hours between 1 and 24.'],
    [{ auto_close_after_hours: '2.5' }, 'auto_close_after_hours', 'Enter a whole number of hours between 1 and 24.'],
  ])('judges %o before sending, under the field %s', async (typed, name, message) => {
    const s = await setup();
    for (const [key, value] of Object.entries(typed)) await ionValue(s.field(key), value, 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.sent()).toEqual([]);
    expect(s.field(name).errorText).toBe(message);
    expect(s.field(name).classList.contains('ion-invalid')).toBe(true);
    expect(s.find('attendance-settings-save-error').exists()).toBe(false);
  });

  it('clears a field’s mark once it is fixed, and then saves', async () => {
    const s = await setup();
    await ionValue(s.field('auto_close_after_hours'), '30', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.field('auto_close_after_hours').errorText).toBe('Enter a whole number of hours between 1 and 24.');
    s.answerBy({ '/api/attendance/settings': [200, { ...DEFAULTS, auto_close_after_hours: 10, saved: true }] });
    await ionValue(s.field('auto_close_after_hours'), '10', 'ionInput');
    expect(s.field('auto_close_after_hours').errorText ?? '').toBe('');
    await click(s.field('save'));
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/attendance/settings', query: {}, body: { auto_close_after_hours: 10 } }]);
    expect(s.find('attendance-settings-saved').exists()).toBe(true);
  });

  it('puts the server’s 422 under its field', async () => {
    const s = await setup();
    s.answerBy({
      '/api/attendance/settings': [422, { error: { code: 'invalid_payload', message: 'Invalid', fields: { auto_close_after_hours: 'Too many' } } }],
    });
    await ionValue(s.field('auto_close_after_hours'), '20', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.field('auto_close_after_hours').errorText).toBe('Too many');
  });

  describe('a refusal by fields (hub#854, as FormModal and the Services settings do: hub#821)', () => {
    const BOTH = 'Fill in both latitude and longitude, or leave both empty.';
    const HOURS = 'Ensure this value is less than or equal to 24.';
    const REFUSAL = { error: { code: 'invalid_payload', message: 'Invalid payload', fields: { workplace_lng: BOTH, auto_close_after_hours: HOURS } } };

    /** Saves a workplace and the hours, and the server refuses the longitude and the hours. */
    async function refused() {
      const s = await setup();
      s.answerBy({ '/api/attendance/settings': [422, REFUSAL] });
      await ionValue(s.field('workplace_lat'), '40.4', 'ionInput');
      await ionValue(s.field('workplace_lng'), '-3.7', 'ionInput');
      await ionValue(s.field('auto_close_after_hours'), '20', 'ionInput');
      await click(s.field('save'));
      await settle();
      return { ...s, ...refusalMarks(s.field, () => s.find('attendance-settings-save-error').exists()) };
    }

    it('the notice goes as soon as something is changed, and a field’s message as soon as that field is', async () => {
      const s = await refused();
      expect(s.notice()).toBe(true);
      expect([s.says('workplace_lng'), s.says('auto_close_after_hours')]).toEqual([BOTH, HOURS]);
      await ionValue(s.field('auto_close_after_hours'), '10', 'ionInput');
      expect(s.notice()).toBe(false);
      expect([s.says('auto_close_after_hours'), s.marked('auto_close_after_hours')]).toEqual(['', false]);
      expect([s.says('workplace_lng'), s.marked('workplace_lng')]).toEqual([BOTH, true]);
    });

    // As what the screen judges itself: the workplace is a pair, so fixing either coordinate lifts both marks.
    it('the coordinates are a pair: changing the latitude lifts the longitude’s message, and not the hours’', async () => {
      const s = await refused();
      await ionValue(s.field('workplace_lat'), '40.5', 'ionInput');
      expect(s.notice()).toBe(false);
      expect([s.says('workplace_lng'), s.marked('workplace_lng')]).toEqual(['', false]);
      expect(s.says('auto_close_after_hours')).toBe(HOURS);
    });
  });

  // The save's notices are every settings page's, right above «Save» (hub#897); the location's go under its button.
  it('a failed save says so right above «Save», not under «Use my current location»', async () => {
    const s = await setup();
    s.answerBy({ '/api/attendance/settings': [500, { error: { code: 'error', message: 'Boom' } }] });
    await ionValue(s.field('auto_close_after_hours'), '20', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.find('attendance-settings-save-error').text()).toBe('Boom');
    expect(between(s.field('auto_close_after_hours'), s.find('attendance-settings-save-error').element, s.field('save'))).toBe(true);
    expect(s.find('attendance-settings-location-error').exists()).toBe(false);
    expect(s.field('auto_close_after_hours').value).toBe('20');
  });

  it('«Save» is on with nothing changed: a tap sends nothing and says the settings are saved', async () => {
    const s = await setup();
    expect(s.field('save').disabled).toBe(false);
    await click(s.field('save'));
    await settle();
    expect([s.sent(), s.find('attendance-settings-saved').exists()]).toEqual([[], true]);
  });

  // hub#894: a save fails with no connection, the hours are typed back to what is saved and «Save» again. What is on
  // screen is what is saved, so it says only that: the failed save's red notice goes with it, until the next refusal.
  it('a failed save, the field typed back and «Save» again: only «Settings saved.», the red notice goes', async () => {
    const s = await setup();
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await ionValue(s.field('auto_close_after_hours'), '13', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect(s.find('attendance-settings-save-error').exists()).toBe(true);
    await ionValue(s.field('auto_close_after_hours'), '12', 'ionInput');
    expect(s.find('attendance-settings-save-error').exists()).toBe(false);
    await click(s.field('save'));
    await settle();
    expect([s.sent().length, s.find('attendance-settings-saved').exists(), s.find('attendance-settings-save-error').exists()]).toEqual([1, true, false]);
    await ionValue(s.field('auto_close_after_hours'), '13', 'ionInput');
    await click(s.field('save'));
    await settle();
    expect([s.sent().length, s.find('attendance-settings-saved').exists(), s.find('attendance-settings-save-error').exists()]).toEqual([2, false, true]);
  });

  it('«Save» shows its save icon, and a spinner instead while saving', async () => {
    const s = await setup();
    let answer!: (response: Response) => void;
    s.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    const icon = () => (s.field('save').querySelector('ion-icon') as (HTMLElement & { icon?: string }) | null)?.icon;
    const spins = () => !!s.field('save').querySelector('ion-spinner');
    expect([icon(), spins()]).toEqual([resolveIcon('lucide:save'), false]);
    await ionValue(s.field('auto_close_after_hours'), '10', 'ionInput');
    await click(s.field('save'));
    expect([icon(), spins(), s.field('save').disabled]).toEqual([undefined, true, true]);
    answer(Response.json({ ...DEFAULTS, auto_close_after_hours: 10, saved: true }));
    await flush();
    await flush();
    expect([icon(), spins(), s.field('save').disabled]).toEqual([resolveIcon('lucide:save'), false, false]);
  });

  it('an employee reads them, read-only, without Save: their form saves nothing', async () => {
    const s = await setup({ session: EMPLOYEE, data: { ...DEFAULTS, require_location: true, workplace_lat: 40.4, workplace_lng: -3.7, workplace_set: true } });
    expect(s.find('attendance-settings-read-only').text()).toContain('Only a manager or an administrator can change these settings.');
    expect([s.field('require_location').disabled, s.field('workplace_lat').disabled, s.field('auto_close_after_hours').disabled]).toEqual([true, true, true]);
    expect(['workplace_lat-sign', 'workplace_lng-sign'].map((name) => s.find(`attendance-settings-${name}`).exists() && s.field(name).disabled)).toEqual([true, true]);
    expect(s.find('attendance-settings-save').exists()).toBe(false);
    expect(s.find('attendance-settings-use-location').exists()).toBe(false);
    await s.find('attendance-settings-form').trigger('submit');
    await settle();
    expect([s.sent(), s.find('attendance-settings-saved').exists()]).toEqual([[], false]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.field('auto_close_after_hours').label).toBe('Marcar a revisar tras (horas)');
    expect(s.find('attendance-settings-use-location').text()).toContain('Usar mi ubicación actual');
    expect(s.field('save').textContent?.trim()).toBe('Guardar');
  });
});

describe('SettingsPage (ATTENDANCE-F04, BASE-F05): left with a change discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await setup();
    return { ...s, change: () => ionValue(s.field('auto_close_after_hours'), '10', 'ionInput'), shown: () => s.field('auto_close_after_hours').value };
  });
});
