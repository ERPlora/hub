// What the tests of the quote's sheet share: a translation that says the key and its values, and the double of an
// Ionic overlay (a popover or a sheet modal) that shows its content while open and, as Ionic does, says `didDismiss`
// once it closes — the sheet's menus act on that.
import { defineComponent, watch } from 'vue';

/** `key {"name":"…"}`: what a test reads instead of a translation. */
export const say = (key: string, params: Record<string, unknown> = {}): string =>
  `${key}${Object.keys(params).length ? ` ${JSON.stringify(params)}` : ''}`;

/** The double of the Ionic overlay `name` (`IonPopover`, `IonModal`), its content painted while open. */
export function overlayStub(name: string) {
  return defineComponent({
    name,
    props: { isOpen: Boolean, event: { type: null, default: undefined } },
    emits: ['didDismiss'],
    setup(props, { emit }) {
      watch(
        () => props.isOpen,
        (now) => !now && emit('didDismiss'),
      );
    },
    template: `<div v-if="isOpen" data-stub="${name}"><slot /></div>`,
  });
}
