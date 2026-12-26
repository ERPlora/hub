// What a condition or a value reads of the event that starts the automation and the last such event did not bring,
// said beside it (WORKBOOK FLOW-F10, F11): the event and each datum by their words, and what to do about it.
import { expect, it } from 'vitest';
import { computed } from 'vue';

import { mountFlow } from '../__tests__/mount-flow';
import { TRIGGER_EVENT } from '../composables/useTriggerEvent';
import NotBroughtNote from './NotBroughtNote.vue';

async function note(paths: string[], locale: 'en' | 'es' = 'es') {
  const m = await mountFlow(NotBroughtNote, {
    locale,
    provide: { [TRIGGER_EVENT as symbol]: computed(() => 'customer.customer.created') },
    props: { paths, steps: [], catalog: null, 'data-testid': 'note' },
  });
  return m.find('note');
}

it('names the event and the datum it did not bring, and what to do', async () => {
  expect((await note(['input.payment_method_name'])).text()).toBe(
    'La última vez que pasó «se crea una ficha de cliente» no trajo «Nombre de la forma de pago». Si no lo trae nunca, elige otro dato o quítalo.',
  );
  expect((await note(['input.payment_method_name'], 'en')).text()).toBe(
    'The last time “a customer card is created” happened, it did not bring “Payment method name”. If it never does, choose another one or take it out.',
  );
});

it('several data, in one line', async () => {
  expect((await note(['input.payment_method_name', 'input.total'])).text()).toBe(
    'La última vez que pasó «se crea una ficha de cliente» no trajo estos datos: «Nombre de la forma de pago», «Total». Si no los trae nunca, elige otros o quítalos.',
  );
  expect((await note(['input.payment_method_name', 'input.total'], 'en')).text()).toBe(
    'The last time “a customer card is created” happened, it did not bring these data: “Payment method name”, “Total”. If it never does, choose others or take them out.',
  );
});

it('is a warning, and nothing without data', async () => {
  expect((await note(['input.total'])).attributes('data-tone')).toBe('warning');
  expect((await note([])).exists()).toBe(false);
});
