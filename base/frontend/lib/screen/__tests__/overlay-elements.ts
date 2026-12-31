// Test doubles of Ionic Vue's inline `IonModal` and `IonPopover` that render their Ionic element, as Ionic does, holding
// their content only while presented, without the `overlay-hidden` mark Ionic takes away on presenting, and taking the
// focus as Ionic does when it presents one: what reads the screen tells a window, and a date field from a time field, by
// them, which the hub's shared doubles (a `div`) do not render. Use it with `vi.mock('@ionic/vue', …)` in the file of the
// test.
import { defineComponent, h, nextTick, onMounted, onUpdated, useTemplateRef, watch } from 'vue';

const overlay = (tag: 'ion-modal' | 'ion-popover') =>
  defineComponent({
    name: tag === 'ion-modal' ? 'IonModal' : 'IonPopover',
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
      let shown = false;
      // Once Ionic's element has loaded: its first render marks it hidden.
      const mark = async () => {
        await host.value?.componentOnReady?.();
        host.value?.classList.toggle('overlay-hidden', !props.isOpen);
        if (props.isOpen && !shown) host.value?.focus();
        shown = props.isOpen;
      };
      // Ionic's own `dismiss()`, as a Cancel or a tap outside calls it.
      const dismiss = async () => {
        emit('willDismiss');
        emit('didDismiss', { detail: { role: 'cancel' } });
        return true;
      };
      onMounted(() => Object.assign(host.value ?? {}, { dismiss }));
      onMounted(mark);
      onUpdated(mark);
      const content = () => (tag === 'ion-modal' ? [h('div', { class: 'ion-delegate-host ion-page' }, slots.default?.())] : slots.default?.());
      return () => h(tag, { ...attrs, ref: 'host' }, props.isOpen ? content() : []);
    },
  });

export async function ionicWithOverlayElements(importOriginal: () => Promise<typeof import('@ionic/vue')>) {
  return { ...(await importOriginal()), IonModal: overlay('ion-modal'), IonPopover: overlay('ion-popover') };
}
