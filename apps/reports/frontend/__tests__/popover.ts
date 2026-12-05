// The double of an inline `ion-popover`: its content while open. Closing, Ionic says `willDismiss` at once and
// `didDismiss` when its animation ends; `closing: 'at-once'` says both as soon as `isOpen` turns false, and `'by-hand'`
// leaves them to the test, which then plays a slow animation.
import { defineComponent, watch } from 'vue';

export function popoverStub(closing: 'at-once' | 'by-hand' = 'at-once') {
  return defineComponent({
    name: 'IonPopover',
    props: { isOpen: Boolean },
    emits: ['willDismiss', 'didDismiss'],
    setup(props, { emit }) {
      watch(
        () => props.isOpen,
        (now) => {
          if (now || closing === 'by-hand') return;
          emit('willDismiss');
          emit('didDismiss');
        },
      );
    },
    template: '<div v-if="isOpen"><slot /></div>',
  });
}
