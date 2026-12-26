// The answer of a ticket by hand lost on its way (KITCHEN-F23): the server made it, the connection was cut and pressing
// «Create ticket» again sent the same dishes to the kitchen twice. The window says that it could not be confirmed, and
// pressing again is the same attempt, which the server answers with the ticket it had made. Opened again, it is another.
import { describe, expect, it } from 'vitest';

import { itAnswersALostWrite } from '../../../../base/frontend/__tests__/attempts';
import { ticket } from '../__tests__/kitchen';
import { click, ionValue } from '../__tests__/mount-kitchen';
import { openTicketForm } from '../__tests__/ticket-form';

const MADE = ticket('t9');

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const f = await openTicketForm({}, {}, locale);
  const fill = () => ionValue(f.field('dish-0-name'), 'Toast', 'ionInput');
  const press = () => click(f.field('submit'));
  f.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await press();
  return {
    ...f,
    fill,
    press,
    change: () => ionValue(f.field('label'), 'Table 4', 'ionInput'),
    error: () => f.inDoc('kitchen-ticket-form-error')?.textContent?.trim(),
    keys: () => f.sent().map((call) => (call.body as { attempt_key?: string }).attempt_key),
  };
}

describe('a ticket by hand whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the ticket was created. Creating it again won’t send it to the kitchen twice.',
      es: 'No hemos podido confirmar si la comanda se creó. Si vuelves a crearla no irá dos veces a cocina.',
    },
    key: /^kitchen-ticket-[0-9a-f-]{36}$/,
    made: [201, MADE],
    reused: 'kitchen.attempt_key_reused',
    lostOnce,
  });

  it('pressed again, hands over the ticket the first try made', async () => {
    const s = await lostOnce();
    s.answer(201, MADE);
    await s.press();
    expect(s.wrapper.emitted('saved')?.at(-1)).toEqual([MADE]);
  });
});
