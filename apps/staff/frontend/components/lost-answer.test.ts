// The answer of a new record lost on its way (STAFF-F01, STAFF-F13): the server made it, the connection was cut and
// pressing the window's button again put the person on the team twice, or gave them the same schedule twice. The window
// says that it could not be confirmed, and pressing again is the same attempt, which the server answers with the record
// it had made. Opened again, it is another one.
import { describe, expect, it } from 'vitest';

import { itAnswersALostWrite } from '../../../../base/frontend/__tests__/attempts';
import { click, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { DETAIL, ROW, setup } from '../__tests__/member-form';
import { setup as openSchedule, SUMMER } from '../__tests__/schedule-form';

const keysOf = (posts: { body: unknown }[]) => posts.map((call) => (call.body as { attempt_key?: string }).attempt_key);

async function memberLostOnce(locale: 'en' | 'es' = 'en') {
  const s = await setup(null, { locale });
  const fill = async () => {
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
  };
  const press = () => click(s.save());
  s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await press();
  return {
    ...s,
    fill,
    press,
    change: () => ionValue(s.field('last_name'), 'Gil', 'ionInput'),
    error: () => s.inDoc('staff-member-form-error')?.textContent?.trim(),
    keys: () => keysOf(s.posts()),
  };
}

async function scheduleLostOnce(locale: 'en' | 'es' = 'en') {
  const s = await openSchedule(null, locale);
  const fill = () => ionValue(s.field('name'), 'Winter', 'ionInput');
  const press = () => click(s.save());
  const posts = () => s.sent().filter((call) => call.method === 'POST');
  s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await press();
  return {
    ...s,
    fill,
    press,
    change: () => ionValue(s.field('name'), 'Summer', 'ionInput'),
    error: () => s.inDoc('staff-schedule-form-error')?.textContent?.trim(),
    keys: () => keysOf(posts()),
  };
}

describe('a new staff member whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the person was added. Saving again won’t add them twice.',
      es: 'No hemos podido confirmar si la ficha se creó. Si vuelves a guardar no se duplicará.',
    },
    key: /^staff-member-[0-9a-f-]{36}$/,
    made: [201, DETAIL],
    reused: 'staff.attempt_key_reused',
    lostOnce: memberLostOnce,
  });

  it('editing a record sends no key: saving the same change twice changes nothing more', async () => {
    const s = await setup(ROW);
    await ionValue(s.field('phone'), '611', 'ionInput');
    await click(s.save());
    expect(s.posts().map((call) => call.body)).toEqual([{ id: 'm1', phone: '611' }]);
  });
});

describe('a new schedule whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the schedule was created. Creating it again won’t create it twice.',
      es: 'No hemos podido confirmar si el horario se creó. Si vuelves a crearlo no se duplicará.',
    },
    key: /^staff-schedule-[0-9a-f-]{36}$/,
    made: [201, { ...SUMMER, name: 'Winter', is_default: true }],
    reused: 'staff.attempt_key_reused',
    lostOnce: scheduleLostOnce,
  });

  it('editing a schedule sends no key: saving it again replaces the same week', async () => {
    const s = await openSchedule(SUMMER);
    s.answer(200, SUMMER);
    await click(s.save());
    const [update] = s.sent().filter((call) => call.method === 'POST');
    expect(update?.body).not.toHaveProperty('attempt_key');
  });
});
