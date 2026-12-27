// The IonModal of the hub's tests (`modal.ts`, which vitest.setup.ts mocks into every test): the test double of
// @erplora/ui, which also looks at a window its page closes right after Save was pressed in it. Ionic keeps a closing
// window painted while its leave animation plays, so whatever its page changed before closing it, or in the same tick,
// is seen for that moment: «New product» turning into «Editing product — Cola» with «Save changes», or every field
// emptied (hub#4973). Here the double stays open for one more render, notes what the window shows then and what it
// showed when Save was pressed, and closes in that same tick. vitest.setup.ts fails a test whose window changed.
// A test presses Save as a person does, once what it changed is painted, and closes as a person does (its Close,
// Cancel or ×) a window that stayed open after Save: closed later from its page, it counts as closed right after Save.
import { defineComponent, h, onBeforeUnmount, onMounted, type PropType, shallowRef, useTemplateRef, watch } from 'vue';

import { IonModalStub, type IonModalStubApi } from '../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';

/** What a person reads of a window: its title, the buttons of its header and footer, and each field with its value. */
export interface Shown {
  title: string[];
  buttons: string[];
  fields: string[];
}

/** A window closed by its page right after Save: what it showed when Save was pressed and as it left. */
export interface Leave {
  window: string;
  pressed: Shown;
  leaving: Shown;
}

const IONIC_FIELDS = 'ion-input, ion-textarea, ion-select, ion-toggle, ion-checkbox, ion-radio-group, ion-segment, ion-range';
const FIELDS = `${IONIC_FIELDS}, input:not([type="hidden"]), textarea, select`;
const BUTTONS = 'ion-header ion-button, ion-footer ion-button, .ep-form-modal__footer ion-button';
const SAVE = '.ep-form-modal__submit';

const words = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').trim();

function valueOf(field: Element): string {
  const own = field as Element & { value?: unknown; checked?: unknown };
  if (typeof own.checked === 'boolean' && /^(ion-toggle|ion-checkbox)$/i.test(field.tagName)) return String(own.checked);
  const value = own.value ?? field.getAttribute('value');
  return Array.isArray(value) ? value.join(',') : words(value == null ? '' : String(value));
}

/** Ionic takes the label of its fields as a property and moves an `aria-label` into what it draws. */
function labelOf(field: Element): string {
  const own = (field as Element & { label?: unknown }).label;
  const label = typeof own === 'string' ? own : (field.getAttribute('label') ?? field.getAttribute('aria-label'));
  return words(label ?? (/^(ion-toggle|ion-checkbox)$/i.test(field.tagName) ? field.textContent : ''));
}

/** A button's words, or the name of one that is only an icon (its `title`, as Ionic moves its `aria-label`). */
const buttonOf = (button: Element): string =>
  words(button.getAttribute('aria-label') ?? button.textContent) || words(button.getAttribute('title'));

/** What `root` shows. A native input Ionic draws inside one of its fields is that field, read once. */
export function shownIn(root: Element): Shown {
  const fields = [...root.querySelectorAll(FIELDS)].filter((field) => !field.parentElement?.closest(IONIC_FIELDS));
  return {
    title: [...root.querySelectorAll('ion-title')].map((title) => words(title.textContent)),
    buttons: [...root.querySelectorAll(BUTTONS)].map(buttonOf),
    fields: fields.map((field) => {
      const id = field.getAttribute('data-testid');
      return `${id ? `${id} ` : ''}${labelOf(field)}=${valueOf(field)}`;
    }),
  };
}

let leaves: Leave[] = [];

const changed = (leave: Leave): boolean => JSON.stringify(leave.pressed) !== JSON.stringify(leave.leaving);

/** The leaves noted since the last call whose window changed; every leave noted is taken away. */
export function changedLeaves(): Leave[] {
  const taken = leaves.filter(changed);
  leaves = [];
  return taken;
}

/** Why a test whose windows changed as they closed fails: each window, what it showed when Save was pressed and as it
 *  left. */
export function saidOf(changes: readonly Leave[]): string {
  const lines = changes.map((leave) => `${leave.window}:\n  when Save was pressed ${JSON.stringify(leave.pressed)}\n  as it closed ${JSON.stringify(leave.leaving)}`);
  return `a window changed what it shows between Save and its close (Ionic paints it while it leaves):\n${lines.join('\n')}`;
}

/** The last leave of the window `testid`, for its own test to check; that window's leaves are taken away. */
export function leaveOf(testid: string): Leave | undefined {
  const mine = leaves.filter((leave) => leave.window === testid);
  leaves = leaves.filter((leave) => leave.window !== testid);
  return mine.at(-1);
}

/** The double's `isOpen`, which stays true for one more render when its page closes it right after Save, so that what
 *  it shows then is noted as `window`; and what the double tells of a press in it and of its own dismissal. */
function useLeaveAfterSave(isOpen: () => boolean, content: () => Element | null, window: () => string) {
  const open = shallowRef(isOpen());
  /** What it showed when Save was last pressed in it, until anything else is pressed in it or it closes. */
  let pressed: Shown | null = null;

  watch(isOpen, (now) => {
    if (now) pressed = null;
    if (now || !pressed || !content()) open.value = now;
  });
  watch(
    isOpen,
    (now) => {
      const shown = content();
      if (now || !pressed || !shown) return;
      leaves.push({ window: window(), pressed, leaving: shownIn(shown) });
      pressed = null;
      open.value = false;
    },
    { flush: 'post' },
  );

  return {
    open,
    onPress(event: Event): void {
      const target = event.target instanceof Element ? event.target : null;
      const saving = event.type === 'submit' || !!target?.closest(SAVE);
      const shown = content();
      pressed = saving && shown ? shownIn(shown) : null;
    },
    /** Dismissed on its own (Escape, a tap outside, Back) while its page still has it open: no leave after Save. */
    onWillDismiss(): void {
      if (isOpen()) pressed = null;
    },
  };
}

/** Ionic's `canDismiss` of `ion-modal`, as the double takes it. */
type CanDismiss = boolean | ((data?: unknown, role?: string) => boolean | Promise<boolean>);

export const LeaveWatchedModal = defineComponent({
  name: 'IonModal',
  inheritAttrs: false,
  props: {
    isOpen: { type: Boolean, default: false },
    backdropDismiss: { type: Boolean, default: true },
    canDismiss: { type: [Boolean, Function] as PropType<CanDismiss>, default: true },
  },
  emits: ['willPresent', 'didPresent', 'willDismiss', 'didDismiss'],
  setup(props, { attrs, slots, emit, expose }) {
    const double = useTemplateRef<IonModalStubApi & { $el: HTMLElement }>('double');
    const leave = useLeaveAfterSave(
      () => props.isOpen,
      () => double.value?.$el.querySelector('.ion-delegate-host') ?? null,
      () => String(attrs['data-testid'] ?? 'a window'),
    );
    // Listened to natively: through Vue, the first listener of a click marks it with the time, and with a frozen clock
    // (`vi.useFakeTimers({ toFake: ['Date'] })`) Vue then skips the window's own listeners attached at that same time.
    onMounted(() => {
      double.value?.$el.addEventListener('click', leave.onPress, true);
      double.value?.$el.addEventListener('submit', leave.onPress, true);
    });
    onBeforeUnmount(() => {
      double.value?.$el.removeEventListener('click', leave.onPress, true);
      double.value?.$el.removeEventListener('submit', leave.onPress, true);
    });
    const forward = (name: 'willPresent' | 'didPresent' | 'didDismiss') => (event?: unknown) => emit(name, event);
    expose({
      dismiss: (role?: string) => double.value?.dismiss(role) ?? false,
      tapBackdrop: () => double.value?.tapBackdrop() ?? false,
    } satisfies IonModalStubApi);

    return () =>
      h(
        IonModalStub,
        {
          ...attrs,
          ref: 'double',
          isOpen: leave.open.value,
          backdropDismiss: props.backdropDismiss,
          canDismiss: props.canDismiss,
          onWillPresent: forward('willPresent'),
          onDidPresent: forward('didPresent'),
          onWillDismiss: (event?: unknown) => {
            leave.onWillDismiss();
            emit('willDismiss', event);
          },
          onDidDismiss: forward('didDismiss'),
        },
        slots,
      );
  },
});
