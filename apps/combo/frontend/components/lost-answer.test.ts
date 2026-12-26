// The answer of a new menu lost on its way (COMBO-F02): the server made it, the connection was cut and pressing «Save»
// again left two menus with the same name. The window says that it could not be confirmed, and pressing again is the
// same attempt, which the server answers with the menu it had made. Opened again, it is another one.
import { describe } from 'vitest';

import { itAnswersALostWrite } from '../../../../base/frontend/__tests__/attempts';
import { MENU, setup } from '../__tests__/menu-form';
import { click, ionValue, settle } from '../__tests__/mount-combo';

async function lostOnce(locale: 'en' | 'es' = 'en') {
  const s = await setup(null, locale);
  const fill = async () => {
    await ionValue(s.field('name'), 'Menu of the day', 'ionInput');
    await ionValue(s.field('price'), '13,50', 'ionInput');
    s.tax().vm.$emit('update:modelValue', { id: 'restaurant.food', label: 'Restaurant — food · 10%' });
    await settle();
  };
  const press = () => click(s.save());
  s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
  await fill();
  await press();
  return {
    ...s,
    fill,
    press,
    change: () => ionValue(s.field('price'), '14,50', 'ionInput'),
    error: () => s.inDoc('combo-menu-form-error')?.textContent?.trim(),
    keys: () => s.sent().filter((call) => call.method === 'POST').map((call) => (call.body as { attempt_key?: string }).attempt_key),
  };
}

describe('a new menu whose answer is lost on its way', () => {
  itAnswersALostWrite({
    said: {
      en: 'We couldn’t confirm whether the menu was created. Saving again won’t create it twice.',
      es: 'No hemos podido confirmar si el menú se creó. Si vuelves a guardar no se duplicará.',
    },
    key: /^combo-menu-[0-9a-f-]{36}$/,
    made: [201, { ...MENU, groups: [], sellable: false, blockers: [] }],
    reused: 'combo.attempt_key_reused',
    lostOnce,
  });
});
