// The answer of a new record lost on its way (STAFF-F01): the server made it, the connection was cut and pressing Save
// again put the person on the team twice. The window says that it could not be confirmed, and pressing again is the same
// attempt, which the server answers with the record it had made. Opened again, it is another one.
import { describe, expect, it } from 'vitest';

import { lastOfIsAnotherAttempt, openedAgain } from '../../../../base/frontend/__tests__/attempts';
import { click, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { DETAIL, ROW, setup } from '../__tests__/member-form';

const SAID = {
  en: 'We couldn’t confirm whether the person was added. Saving again won’t add them twice.',
  es: 'No hemos podido confirmar si la ficha se creó. Si vuelves a guardar no se duplicará.',
};
const KEY = /^staff-member-[0-9a-f-]{36}$/;

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const s = await setup(null, { locale });
  const fill = async () => {
    await ionValue(s.field('first_name'), 'Bea', 'ionInput');
    await ionValue(s.field('last_name'), 'Ruiz', 'ionInput');
  };
  const error = () => s.inDoc('staff-member-form-error')?.textContent?.trim();
  const keys = () => s.posts().map((call) => (call.body as { attempt_key?: string }).attempt_key);
  s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await click(s.save());
  return { ...s, fill, error, keys };
}

describe('a new staff member whose answer is lost on its way', () => {
  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    expect((await lostOnce(locale)).error()).toBe(SAID[locale]);
  });

  it('is the same attempt when pressed again, and closes', async () => {
    const s = await lostOnce();
    s.answer(201, DETAIL);
    await click(s.save());
    const [lost, again] = s.keys();
    expect(lost).toMatch(KEY);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('changed before pressing again, it says that they were already added, and pressing once more is another attempt', async () => {
    const s = await lostOnce();
    const made = 'Bea Ruiz was already added.';
    s.answer(409, { error: { code: 'staff.attempt_key_reused', message: made } });
    await ionValue(s.field('last_name'), 'Gil', 'ionInput');
    await click(s.save());
    expect(s.error()).toBe(made);
    await click(s.save());
    lastOfIsAnotherAttempt(3, s.keys(), KEY);
  });

  it('opened again, is another attempt', async () => {
    const s = await lostOnce();
    await openedAgain(s.wrapper);
    expect(s.error()).toBeUndefined();
    await s.fill();
    await click(s.save());
    lastOfIsAnotherAttempt(2, s.keys(), KEY);
  });

  it('editing a record sends no key: saving the same change twice changes nothing more', async () => {
    const s = await setup(ROW);
    await ionValue(s.field('phone'), '611', 'ionInput');
    await click(s.save());
    expect(s.posts().map((call) => call.body)).toEqual([{ id: 'm1', phone: '611' }]);
  });
});
