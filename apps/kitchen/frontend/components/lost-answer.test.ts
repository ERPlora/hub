// The answer of a ticket by hand lost on its way (KITCHEN-F23): the server made it, the connection was cut and pressing
// «Create ticket» again sent the same dishes to the kitchen twice. The window says that it could not be confirmed, and
// pressing again is the same attempt, which the server answers with the ticket it had made. Opened again, it is another.
import { describe, expect, it } from 'vitest';

import { lastOfIsAnotherAttempt, openedAgain } from '../../../../base/frontend/__tests__/attempts';
import { ticket } from '../__tests__/kitchen';
import { click, ionValue, mountKitchen, settle } from '../__tests__/mount-kitchen';
import TicketFormModal from './TicketFormModal.vue';

const SAID = {
  en: 'We couldn’t confirm whether the ticket was created. Creating it again won’t send it to the kitchen twice.',
  es: 'No hemos podido confirmar si la comanda se creó. Si vuelves a crearla no irá dos veces a cocina.',
};
const KEY = /^kitchen-ticket-[0-9a-f-]{36}$/;

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const m = await mountKitchen(TicketFormModal, { props: { open: false }, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`kitchen-ticket-form-${name}`);
  const fill = () => ionValue(field('dish-0-name'), 'Toast', 'ionInput');
  const error = () => m.inDoc('kitchen-ticket-form-error')?.textContent?.trim();
  const keys = () => m.sent().map((call) => (call.body as { attempt_key?: string }).attempt_key);
  m.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await click(field('submit'));
  return { ...m, field, fill, error, keys };
}

describe('a ticket by hand whose answer is lost on its way', () => {
  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    expect((await lostOnce(locale)).error()).toBe(SAID[locale]);
  });

  it('is the same attempt when pressed again, and closes with the ticket made', async () => {
    const s = await lostOnce();
    const made = ticket('t9');
    s.answer(201, made);
    await click(s.field('submit'));
    const [lost, again] = s.keys();
    expect(lost).toMatch(KEY);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('saved')?.at(-1)).toEqual([made]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('changed before pressing again, it says that the ticket was already created, and pressing once more is another attempt', async () => {
    const s = await lostOnce();
    const made = 'Ticket 20261014-0001 was already created.';
    s.answer(409, { error: { code: 'kitchen.attempt_key_reused', message: made } });
    await ionValue(s.field('label'), 'Table 4', 'ionInput');
    await click(s.field('submit'));
    expect(s.error()).toBe(made);
    await click(s.field('submit'));
    lastOfIsAnotherAttempt(3, s.keys(), KEY);
  });

  it('opened again, is another attempt', async () => {
    const s = await lostOnce();
    await openedAgain(s.wrapper);
    expect(s.error()).toBeUndefined();
    await s.fill();
    await click(s.field('submit'));
    lastOfIsAnotherAttempt(2, s.keys(), KEY);
  });
});
