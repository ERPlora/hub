<script lang="ts">
export interface SheetMenuOption {
  id: string;
  label: string;
  /** `juego:nombre`, registered. */
  icon: string;
  danger?: boolean;
  /** The one in use, of a menu that chooses one. */
  checked?: boolean;
}
</script>

<script setup lang="ts">
// The menu of the sheet's «⋮» and «+»: beside what opened it on a wide screen, and coming up from the bottom on a
// phone or when nothing is left to open beside, with its title and Cancel. Each option says what it does with its
// icon and its words; picking one closes it, and what was picked is said once the menu is gone: moving its row while
// it closes would leave its focus trap behind, holding the keyboard on an invisible «Remove».
import { HubIcon, useNarrowPage } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonModal, IonPopover } from '@ionic/vue';
import { computed } from 'vue';

import './sheet-pieces.css';

const props = defineProps<{
  title: string;
  options: readonly SheetMenuOption[];
  /** Its hooks: `<testid>-<option id>`, `-title` and `-cancel`. */
  testid: string;
  /** The tap that opened it, which a wide screen places it beside. */
  event?: Event;
  /** It comes up from the bottom at any width: what opened it was a row of the bar's «⋮», already gone. */
  raised?: boolean;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ pick: [id: string] }>();
const phone = useNarrowPage();
const fromBottom = computed(() => phone.value || props.raised);

let picked: string | null = null;

function pick(id: string): void {
  picked = id;
  open.value = false;
}

function dismissed(): void {
  open.value = false;
  const id = picked;
  picked = null;
  if (id) emit('pick', id);
}
</script>

<template>
  <component
    :is="fromBottom ? IonModal : IonPopover"
    class="sheet-menu"
    :class="{ 'sheet-menu--sheet': fromBottom }"
    :is-open="open"
    :event="fromBottom ? undefined : event"
    :arrow="fromBottom ? undefined : false"
    :reference="fromBottom ? undefined : 'trigger'"
    :breakpoints="fromBottom ? [0, 1] : undefined"
    :initial-breakpoint="fromBottom ? 1 : undefined"
    :handle="fromBottom ? true : undefined"
    alignment="end"
    @did-dismiss="dismissed"
  >
    <p
      v-if="fromBottom"
      class="sheet-menu__title"
      :data-testid="`${testid}-title`"
    >
      {{ title }}
    </p>
    <ion-list
      lines="none"
      class="sheet-menu__list"
      :data-testid="testid"
    >
      <ion-item
        v-for="option in options"
        :key="option.id"
        button
        :detail="false"
        class="sheet-menu__item"
        :class="{ 'sheet-menu__item--danger': option.danger }"
        :data-testid="`${testid}-${option.id}`"
        @click="pick(option.id)"
      >
        <HubIcon
          slot="start"
          :name="option.icon"
        />
        <ion-label>{{ option.label }}</ion-label>
        <HubIcon
          v-if="option.checked"
          slot="end"
          name="ion:checkmark-outline"
          :label="$t('invoice.sheet.menu.inUse')"
          :data-testid="`${testid}-${option.id}-checked`"
        />
      </ion-item>
    </ion-list>
    <ion-button
      v-if="fromBottom"
      expand="block"
      fill="outline"
      class="sheet-menu__cancel"
      :data-testid="`${testid}-cancel`"
      @click="open = false"
    >
      {{ $t('invoice.sheet.menu.cancel') }}
    </ion-button>
  </component>
</template>
