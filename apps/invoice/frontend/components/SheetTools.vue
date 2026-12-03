<script setup lang="ts">
// The handle and the «⋮» of a block or a row of the sheet. The handle is Ionic's reorder grip (a drag moves it within
// its group) and a button for the keyboard (Space lifts it, the arrows move it, Space drops it). «⋮» offers to move it
// up or down, duplicate it and remove it. Neither says a word of its own: each is named after what it moves.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonReorder } from '@ionic/vue';
import { computed, nextTick, shallowRef, watch } from 'vue';

import { useT } from '../composables/useT';
import SheetMenu, { type SheetMenuOption } from './SheetMenu.vue';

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
    /** Its place: once a lifted one has moved, its handle takes the focus back, which the move took away. */
    place?: number;
  }>(),
  { first: false, last: false, lifted: false, fixed: false, place: 0 },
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
watch(
  () => props.place,
  () => {
    if (props.lifted) void nextTick(() => handle.value?.$el.focus());
  },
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
      fill="clear"
      color="medium"
      class="sheet-tools__more"
      aria-haspopup="menu"
      :aria-expanded="open ? 'true' : 'false'"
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

<style scoped>
/* Laid over what it moves: the handle at its start, «⋮» at its end; the page places them (in the paper's margin for a
   block, in the row's own columns for a row) through --sheet-tools-inset. */
.sheet-tools {
  position: absolute;
  inset: var(--sheet-tools-inset, 0 0 auto 0);
  z-index: 2;
  display: flex;
  justify-content: space-between;
  pointer-events: none;
}
.sheet-tools > * {
  pointer-events: auto;
}
.sheet-tools__handle {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  color: #4a5361;
  font-size: 20px;
  cursor: grab;
}
.sheet-tools__handle:focus-visible {
  outline: 2px solid var(--ep-primary-text);
  outline-offset: 2px;
}
.sheet-tools__handle[aria-pressed='true'] {
  background: #e3f2fa;
  color: #0b5f8a;
}
.sheet-tools__more {
  --padding-start: 0;
  --padding-end: 0;
  width: 44px;
  height: 44px;
  margin: 0;
  color: #4a5361;
}
</style>
