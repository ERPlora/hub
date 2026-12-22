// A window is in the page from the moment it opens until Ionic has closed it (`didDismiss`), and out of it while closed,
// so what it reads live is followed only while it is up. Taken out before Ionic closes it, the screen underneath would
// stay hidden from a screen reader until a reload.
import { flushPromises, mount } from '@vue/test-utils';
import { IonModal } from '@ionic/vue';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, onUnmounted, ref } from 'vue';

import { useWindowMount } from './window-mount';

/** Ionic done with a window it closed: the rest of its closing runs in microtasks, the window leaves on the next task. */
/** The microtasks in which Ionic finishes closing a window after its didDismiss. */
const flushMicrotasks = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const afterIonic = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await flushPromises();
};

describe('useWindowMount', () => {
  it('is out while closed and in from the opening', async () => {
    const open = ref(false);
    const { mounted } = useWindowMount(open);
    expect(mounted.value).toBe(false);
    open.value = true;
    await nextTick();
    expect(mounted.value).toBe(true);
    expect(useWindowMount(ref(true)).mounted.value).toBe(true);
  });

  it('stays in once told to close, until Ionic has closed it; with no open state given, it keeps its own', async () => {
    const { open, mounted, dismissed } = useWindowMount();
    expect(mounted.value).toBe(false);
    open.value = true;
    await nextTick();
    open.value = false;
    await afterIonic();
    expect(mounted.value).toBe(true);
    dismissed();
    await afterIonic();
    expect(mounted.value).toBe(false);
  });

  it('leaves only once Ionic has put the window back where it was, after its didDismiss', async () => {
    const open = ref(false);
    const { mounted, dismissed } = useWindowMount(open);
    open.value = true;
    await nextTick();
    open.value = false;
    dismissed();
    await flushMicrotasks();
    expect(mounted.value).toBe(true);
    await afterIonic();
    expect(mounted.value).toBe(false);
  });

  it('leaves when Ionic closes it on its own and the page hears of it right after (a tap outside, Escape)', async () => {
    const open = ref(true);
    const { mounted, dismissed } = useWindowMount(open);
    dismissed();
    open.value = false;
    await afterIonic();
    expect(mounted.value).toBe(false);
  });

  it('stays in when it opened again before Ionic had finished closing it', async () => {
    const open = ref(true);
    const { mounted, dismissed } = useWindowMount(open);
    open.value = false;
    await nextTick();
    open.value = true;
    dismissed();
    await afterIonic();
    expect(mounted.value).toBe(true);
  });

  it('a window leaves only once Ionic has closed it, its didDismiss heard through the page', async () => {
    const log: string[] = [];
    const Window = defineComponent({
      props: { open: Boolean },
      emits: ['update:open'],
      setup(props, { emit }) {
        onUnmounted(() => log.push('left'));
        const closed = () => {
          log.push('closed');
          emit('update:open', false);
        };
        return () => h(IonModal, { isOpen: props.open, onDidDismiss: closed }, () => h('p', 'Vouchers'));
      },
    });
    const open = ref(false);
    const wrapper = mount({
      setup() {
        const { mounted, dismissed } = useWindowMount(open);
        return () => h('div', mounted.value ? [h(Window, { open: open.value, 'onUpdate:open': (now: boolean) => (open.value = now), onDidDismiss: dismissed })] : []);
      },
    });
    open.value = true;
    await flushPromises();
    expect([wrapper.findComponent(Window).exists(), log]).toEqual([true, []]);
    open.value = false;
    await afterIonic();
    expect([wrapper.findComponent(Window).exists(), log]).toEqual([false, ['closed', 'left']]);
  });
});
