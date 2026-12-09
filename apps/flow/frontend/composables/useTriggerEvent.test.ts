// The event the automation being edited starts on reaches what sits deep in the editor (a condition's rows, a step's
// line, «Which data?») without each card in between passing it on, and follows the person changing it.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountFlow } from '../__tests__/mount-flow';
import { provideTriggerEvent, useTriggerEvent } from './useTriggerEvent';

/** Says the event it reads, as a condition's rows deep in the editor would. */
const Reader = () => h('p', useTriggerEvent().value || '(none)');

describe('useTriggerEvent', () => {
  it('reads the event the editor starts on, and follows a change', async () => {
    const event = ref('whatsapp_inbox.message.received');
    const m = await mountFlow(
      defineComponent({
        setup() {
          provideTriggerEvent(() => event.value);
          return () => h(Reader);
        },
      }),
    );
    expect(m.wrapper.text()).toBe('whatsapp_inbox.message.received');
    event.value = 'sale.sale.completed';
    await m.wrapper.vm.$nextTick();
    expect(m.wrapper.text()).toBe('sale.sale.completed');
  });

  it('is none outside an editor', async () => {
    const m = await mountFlow(Reader);
    expect(m.wrapper.text()).toBe('(none)');
  });
});
