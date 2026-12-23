<script setup lang="ts">
// The handle and the «⋮» of a block or a row of the sheet. The handle is Ionic's reorder grip (a drag moves it within
// its group) and a button for the keyboard (Space lifts it, the arrows move it, Space drops it). «⋮» offers to move it
// up or down, duplicate it and remove it. Neither says a word of its own: each is named after what it moves.
import { HubIcon, vNativeAria } from '@erplora/ui/shell';
import { IonButton, IonReorder } from '@ionic/vue';
import { computed, nextTick, shallowRef, watch } from 'vue';

import { useT } from '../composables/useT';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';
import './sheet-pieces.css';

const props = withDefaults(
  defineProps<{
    /** What it is, for its buttons' names («Not included», «Item 2»). */
    name: string;
    /** Its hooks: `<testid>-handle`, `-more` and `-menu-<option>`. */
    testid: string;
    first?: boolean;
    last?: boolean;
    lifted?: boolean;
    /** It stays where it is (the footnote): no handle, and «⋮» only removes it. */
    fixed?: boolean;
    /** The keyboard is moving it: its handle keeps the focus, which a move or a new paint would take away. */
    held?: boolean;
    /** Its place: once a held one has moved, its handle takes the focus back. */
    place?: number;
  }>(),
  { first: false, last: false, lifted: false, fixed: false, held: false, place: 0 },
);

const emit = defineEmits<{
  act: [id: 'up' | 'down' | 'duplicate' | 'remove'];
  keydown: [event: KeyboardEvent];
  blur: [];
}>();

const t = useT();
const open = shallowRef(false);
const anchor = shallowRef<Event>();
const moveLabel = computed(() => t('invoice.sheet.menu.move', { name: props.name }));
const moreLabel = computed(() => t('invoice.sheet.menu.more', { name: props.name }));

const options = computed<SheetMenuOption[]>(() => {
  const remove: SheetMenuOption = { id: 'remove', label: t('invoice.sheet.menu.remove'), icon: 'ion:trash-outline', danger: true };
  if (props.fixed) return [remove];
  return [
    ...(props.first ? [] : [{ id: 'up', label: t('invoice.sheet.menu.up'), icon: 'ion:chevron-up-outline' }]),
    ...(props.last ? [] : [{ id: 'down', label: t('invoice.sheet.menu.down'), icon: 'ion:chevron-down-outline' }]),
    { id: 'duplicate', label: t('invoice.sheet.menu.duplicate'), icon: 'ion:copy-outline' },
    remove,
  ];
});

const handle = shallowRef<{ $el: HTMLElement }>();
// Immediate: a block that crosses the table is painted anew in the other group, and its new handle takes the focus.
watch(
  () => props.place,
  () => {
    if (props.held) void nextTick(() => handle.value?.$el.focus());
  },
  { immediate: true },
);

function present(event: Event): void {
  anchor.value = event;
  open.value = true;
}
</script>

<template>
  <div class="sheet-tools">
    <ion-reorder
      v-if="!fixed"
      ref="handle"
      class="sheet-tools__handle"
      tabindex="0"
      role="button"
      :aria-label="moveLabel"
      :title="moveLabel"
      :aria-pressed="lifted ? 'true' : 'false'"
      :data-testid="`${testid}-handle`"
      @keydown="emit('keydown', $event)"
      @blur="emit('blur')"
    />
    <span v-if="fixed" />
    <ion-button
      v-native-aria="{ 'aria-expanded': open ? 'true' : 'false' }"
      fill="clear"
      color="medium"
      class="sheet-tools__more"
      aria-haspopup="menu"
      :aria-label="moreLabel"
      :title="moreLabel"
      :data-testid="`${testid}-more`"
      @click="present"
    >
      <HubIcon
        slot="icon-only"
        name="ion:ellipsis-vertical"
      />
    </ion-button>
    <SheetMenu
      v-model:open="open"
      :event="anchor"
      :title="name"
      :options="options"
      :testid="`${testid}-menu`"
      @pick="emit('act', $event as 'up' | 'down' | 'duplicate' | 'remove')"
    />
  </div>
</template>
