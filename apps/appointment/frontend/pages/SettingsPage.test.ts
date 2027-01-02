// Appointments → Settings (WORKBOOK «Ajustes de Citas»; APPOINTMENT-F19): only for whoever may save them.
// The values come live (the factory ones until the business saves); «Save» sends only the fields the
// person touched and changed, says «Settings saved.», and a refusal goes under its field.
import { describe, expect, it } from 'vitest';

import type { SettingsOut } from '../../../../frontend/generated/operation-types/appointment';
import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { click, EMPLOYEE, ionChecked, ionValue, type MountOptions, mountAppointment, settle } from '../__tests__/mount-appointment';
import SettingsPage from './SettingsPage.vue';

const OP = 'appointment.settings.get';
const SETTINGS: SettingsOut = {
  default_duration: 60,
  min_booking_notice: 60,
  max_advance_booking: 90,
  allow_overlapping: true,
  allow_customer_cancellation: true,
  cancellation_notice_hours: 24,
  calendar_start_hour: 8,
  calendar_end_hour: 20,
  slot_interval: 15,
  auto_confirm_online: true,
  offer_rebooking: true,
  timezone: 'Europe/Madrid',
};

type Control = HTMLElement & { label?: string; value?: unknown; checked?: boolean; errorText?: string; disabled?: boolean };

async function setup(options: MountOptions = {}) {
  const m = await mountAppointment(SettingsPage, { path: '/appointment/settings', ...options });
  await m.live();
  const field = (name: string) => m.inDoc(`appointment-settings-${name}`) as Control;
  return { ...m, field, show: (data: unknown) => m.result(OP, data) };
}

describe('SettingsPage', () => {
  it('paints the settings with the old labels', async () => {
    const s = await setup();
    expect(s.field('loading')?.textContent).toContain('Loading settings…');
    await s.show(SETTINGS);
    expect([s.field('default_duration').label, s.field('min_booking_notice').label, s.field('slot_interval').label]).toEqual([
      'Default duration (minutes)',
      'Minimum booking notice (minutes)',
      'Slot interval (minutes)',
    ]);
    expect([s.field('calendar_start_hour').value, s.field('auto_confirm_online').checked]).toEqual(['8', true]);
    expect(s.field('auto_confirm_online').textContent).toBe('Confirm bookings made by the customer automatically');
    expect([s.field('save').textContent?.trim(), s.field('save').disabled]).toEqual(['Save', true]);
  });

  // On a phone a label stays on one line: what a value means goes under its field, as the booking notice does.
  it('the furthest a customer may book says its days in the label, and that 0 is no limit under the field', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    const field = s.field('max_advance_booking') as Control & { helperText?: string };
    expect([field.label, field.helperText]).toEqual(['Book at most this far ahead (days)', '0 = no limit']);
    expect((s.field('min_booking_notice') as Control & { helperText?: string }).helperText).toBe(
      'Applies to the bookings customers make themselves. From the front desk you can always book for right now.',
    );
  });

  // As the old settings: each switch says what it does first and sits at the end of its row.
  it('each switch is its label, then the switch at the end of the row', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    const toggle = s.field('allow_overlapping') as Control & { labelPlacement?: string; justify?: string };
    expect([toggle.labelPlacement, toggle.justify]).toEqual(['start', 'space-between']);
  });

  it('saves only what was touched and changed, and says so', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    await ionValue(s.field('slot_interval'), '30', 'ionInput');
    await ionChecked(s.field('auto_confirm_online'), false);
    s.answer(200, { ...SETTINGS, slot_interval: 30, auto_confirm_online: false });
    await click(s.field('save'));
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/appointment/settings', query: {}, body: { slot_interval: 30, auto_confirm_online: false } },
    ]);
    await settle();
    expect(s.field('saved')?.textContent).toContain('Settings saved.');
    // Enter in a field submits the form (Ionic puts a hidden submit button in it): the same save as «Save».
    await ionValue(s.field('default_duration'), '45', 'ionInput');
    await pressEnter(s.inDoc('appointment-settings'));
    expect(s.sent().at(-1)?.body).toEqual({ default_duration: 45 });
  });

  it('turns off the offer to book the next appointment at the till, and only that is sent', async () => {
    const s = await setup();
    await s.show({ ...SETTINGS, offer_rebooking: true });
    expect(s.field('offer_rebooking').textContent).toBe('Offer to book the next appointment when charging one');
    expect(s.field('offer_rebooking').checked).toBe(true);
    await ionChecked(s.field('offer_rebooking'), false);
    s.answer(200, { ...SETTINGS, offer_rebooking: false });
    await click(s.field('save'));
    expect(s.sent()).toEqual([
      { method: 'POST', path: '/api/appointment/settings', query: {}, body: { offer_rebooking: false } },
    ]);
    await settle();
    expect(s.field('offer_rebooking').checked).toBe(false);
  });

  it('puts a refusal under its field', async () => {
    const s = await setup();
    await s.show(SETTINGS);
    await ionValue(s.field('calendar_end_hour'), '7', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { calendar_end_hour: 'The calendar has to end after it starts.' } } });
    await click(s.field('save'));
    expect(s.field('calendar_end_hour').errorText).toBe('The calendar has to end after it starts.');
    expect(s.field('save-error')?.textContent).toContain('The settings could not be saved.');
    expect(s.field('save-error')?.textContent).toContain('Check the fields.');
  });

  describe('a refusal by fields (hub#854, as FormModal and the Services settings do: hub#821)', () => {
    const REFUSAL = {
      error: {
        code: 'invalid_payload',
        message: 'Invalid payload',
        fields: {
          calendar_end_hour: 'The calendar has to end after it starts.',
          slot_interval: 'Ensure this value is greater than or equal to 5.',
        },
      },
    };

    /** Saves an upside-down calendar and a 1-minute slot, and the server refuses both fields. */
    async function refused() {
      const s = await setup();
      await s.show(SETTINGS);
      s.answer(422, REFUSAL);
      await ionValue(s.field('calendar_end_hour'), '7', 'ionInput');
      await ionValue(s.field('slot_interval'), '1', 'ionInput');
      await click(s.field('save'));
      /** Whether the red notice is on screen. */
      const notice = () => s.field('save-error') !== null;
      const says = (name: string) => s.field(name).errorText ?? '';
      const marked = (name: string) => s.field(name).classList.contains('ion-invalid');
      return { ...s, notice, says, marked };
    }

    it('the notice goes as soon as something is changed, and a field’s message as soon as that field is', async () => {
      const s = await refused();
      expect(s.notice()).toBe(true);
      expect([s.says('calendar_end_hour'), s.says('slot_interval')]).toEqual([
        'The calendar has to end after it starts.',
        'Ensure this value is greater than or equal to 5.',
      ]);
      await ionValue(s.field('calendar_end_hour'), '20', 'ionInput');
      expect(s.notice()).toBe(false);
      expect([s.says('calendar_end_hour'), s.marked('calendar_end_hour')]).toEqual(['', false]);
      expect([s.says('slot_interval'), s.marked('slot_interval')]).toEqual(['Ensure this value is greater than or equal to 5.', true]);
    });

    it('the calendar’s reason under one hour goes when the other hour is corrected', async () => {
      const s = await refused();
      await ionValue(s.field('calendar_start_hour'), '5', 'ionInput');
      expect([s.says('calendar_end_hour'), s.marked('calendar_end_hour')]).toEqual(['', false]);
      expect(s.says('slot_interval')).toBe('Ensure this value is greater than or equal to 5.');
    });

    it('back to the saved values, with «Save» off, nothing of the refusal is left', async () => {
      const s = await refused();
      await ionValue(s.field('calendar_end_hour'), '20', 'ionInput');
      await ionValue(s.field('slot_interval'), '15', 'ionInput');
      expect(s.field('save').disabled).toBe(true);
      expect([s.notice(), s.says('calendar_end_hour'), s.says('slot_interval')]).toEqual([false, '', '']);
    });
  });

  it('is closed to who may not change them', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.field('forbidden')?.textContent).toContain('You do not have permission');
  });
});

describe('SettingsPage (APPOINTMENT-F19): left with a change discarded', () => {
  itReleasesOnLeave(async () => {
    const s = await setup();
    await s.show(SETTINGS);
    return { ...s, change: () => ionValue(s.field('slot_interval'), '30', 'ionInput'), shown: () => s.field('slot_interval').value };
  });
});
