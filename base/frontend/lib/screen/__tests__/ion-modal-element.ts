// A test double of Ionic Vue's inline `IonModal` that renders the `ion-modal` element, as Ionic does, holding its content
// only while presented and without the `overlay-hidden` mark Ionic takes away on presenting: what reads the screen tells
// a window by them, which the hub's shared double (a `div`) does not render. Use it with `vi.mock('@ionic/vue', …)` in
// the file of the test.
import { defineComponent, h, nextTick, onUpdated, onMounted, useTemplateRef, watch } from 'vue';

const IonModalElement = defineComponent({
  name: 'IonModal',
  inheritAttrs: false,
  props: { isOpen: { type: Boolean, default: false } },
  emits: ['willPresent', 'didPresent', 'willDismiss', 'didDismiss'],
  setup(props, { attrs, slots, emit }) {
    watch(
      () => props.isOpen,
      (open) => {
        emit(open ? 'willPresent' : 'willDismiss');
        void nextTick().then(() => emit(open ? 'didPresent' : 'didDismiss', { detail: { role: undefined } }));
      },
      { immediate: true },
    );
    const host = useTemplateRef<HTMLElement & { componentOnReady?: () => Promise<unknown> }>('host');
    // Once Ionic's element has loaded: its first render marks it hidden.
    const mark = async () => {
      await host.value?.componentOnReady?.();
      host.value?.classList.toggle('overlay-hidden', !props.isOpen);
    };
    onMounted(mark);
    onUpdated(mark);
    return () => h('ion-modal', { ...attrs, ref: 'host' }, props.isOpen ? [h('div', { class: 'ion-delegate-host ion-page' }, slots.default?.())] : []);
  },
});

export async function ionicWithModalElement(importOriginal: () => Promise<typeof import('@ionic/vue')>) {
  return { ...(await importOriginal()), IonModal: IonModalElement };
}
