// The answer of a new repeating appointment or a new block lost on its way (APPOINTMENT-F12, F16): the server made it,
// the connection was cut and pressing the window's button again left two equal series, or two equal blocks at the same
// time. The window says that it could not be confirmed, and pressing again is the same attempt, which the server answers
// with what it had made. Opened again, it is another one.
import { describe, expect, it } from 'vitest';

import { itAnswersALostWrite, pressedWithTheAnswerLost } from '../../../../base/frontend/__tests__/attempts';
import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import CustomerSearch from '../../../customer/frontend/components/CustomerSearch.vue';
import { PRESET, setup as openBlock } from '../__tests__/block-form';
import { LUNCH } from '../__tests__/blocks';
import { click, ionValue } from '../__tests__/mount-appointment';
import { OUTCOME, SERIES, setup as openSeries } from '../__tests__/series-form';

async function seriesLostOnce(locale: 'en' | 'es' = 'en') {
  const s = await openSeries({}, locale);
  return pressedWithTheAnswerLost(s, {
    // Who, what and when as a person picks them, without the search for services: the connection is cut.
    fill: async () => {
      s.wrapper.findComponent(CustomerSearch).vm.$emit('update:modelValue', { customer_id: 'c1', customer_name: 'Lucía Pérez', customer_tax_id: '', customer_address: '', customer_country: '' });
      s.combo('series-form-service-add').vm.$emit('update:modelValue', { id: 'cut', label: 'Haircut' });
      s.combo('series-form-staff').vm.$emit('update:modelValue', { id: 's1', label: 'Ana López' });
      await pick(s.field('start_date'), '2026-10-19');
      await pick(s.field('time'), '11:00');
    },
    press: () => click(s.submit()),
    change: () => pick(s.field('time'), '12:00'),
    error: () => s.inDoc('series-form-error')?.textContent?.trim(),
    posts: () => s.sent().filter((call) => call.method === 'POST'),
  });
}

async function blockLostOnce(locale: 'en' | 'es' = 'en') {
  const s = await openBlock({ preset: PRESET }, locale);
  return pressedWithTheAnswerLost(s, {
    fill: () => ionValue(s.inDoc('appointment-block-title'), 'Team lunch', 'ionInput'),
    press: () => click(s.inDoc('appointment-block-submit')),
    change: () => ionValue(s.inDoc('appointment-block-title'), 'Team meeting', 'ionInput'),
    error: () => s.inDoc('appointment-block-error')?.textContent?.trim(),
    posts: () => s.sentBodies().filter((call) => call.method === 'POST'),
  });
}

describe('a new repeating appointment whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the repeating appointment was created. Creating it again won’t create it twice.',
      es: 'No hemos podido confirmar si la cita periódica se creó. Si vuelves a crearla no se duplicará.',
    },
    key: /^appointment-series-[0-9a-f-]{36}$/,
    made: [201, OUTCOME],
    reused: 'appointment.attempt_key_reused',
    lostOnce: seriesLostOnce,
  });

  it('editing a series sends no key: saving the same change twice changes nothing more', async () => {
    const s = await openSeries({ series: SERIES, fromDate: '2026-11-02' });
    await pick(s.field('time'), '12:00');
    s.answer(200, { recurring: SERIES, moved: 0, cancelled: 0, locked: 0, charged: 0, open_check: 0, started: 0, skipped: [], booked: 0, not_booked: [], next_from: null });
    await click(s.submit());
    const [update] = s.sent().filter((call) => call.method === 'POST');
    expect(update?.body).not.toHaveProperty('attempt_key');
  });
});

describe('a new block whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the time was blocked. Blocking it again won’t block it twice.',
      es: 'No hemos podido confirmar si el tiempo se bloqueó. Si vuelves a bloquearlo no se duplicará.',
    },
    key: /^appointment-block-[0-9a-f-]{36}$/,
    made: [200, { ...LUNCH, title: 'Team lunch' }],
    reused: 'appointment.attempt_key_reused',
    lostOnce: blockLostOnce,
  });

  it('changing a block sends no key: the same change saved twice changes it once', async () => {
    const s = await openBlock({ block: LUNCH });
    await ionValue(s.inDoc('appointment-block-title'), 'Long lunch', 'ionInput');
    s.answer(200, { ...LUNCH, title: 'Long lunch' });
    await click(s.inDoc('appointment-block-submit'));
    const [change] = s.sentBodies().filter((call) => call.method === 'POST');
    expect(change?.body).not.toHaveProperty('attempt_key');
  });
});
