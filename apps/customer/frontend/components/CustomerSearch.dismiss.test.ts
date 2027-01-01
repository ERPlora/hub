// CustomerSearch says when Ionic has closed its window (`didDismiss`). A screen whose pick takes the search out (the
// WhatsApp inbox's panel once the conversation has its card) keeps it in until then with useWindowMount: taken out
// while Ionic is still closing the window, Ionic throws putting it back where it was.
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { holdLeaveAnimations } from '../../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';
import { flush, mountCustomer } from '../__tests__/mount-customer';
import CustomerSearch from './CustomerSearch.vue';

describe('CustomerSearch: its window', () => {
  it('says when Ionic has closed it, not when it is told to close', async () => {
    const open = ref(true);
    const Host = defineComponent({
      setup: () => () => h(CustomerSearch, { modelValue: null, open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }),
    });
    const m = await mountCustomer(Host);
    const search = m.wrapper.findComponent(CustomerSearch);
    const endLeave = holdLeaveAnimations();
    open.value = false;
    await flush();
    expect(search.emitted('didDismiss') ?? [], 'Ionic is still closing it').toHaveLength(0);
    endLeave();
    await flush();
    expect(search.emitted('didDismiss') ?? []).toHaveLength(1);
  });
});
