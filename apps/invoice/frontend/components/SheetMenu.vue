<script lang="ts">
export interface SheetMenuOption {
  id: string;
  label: string;
  /** `juego:nombre`, registered. */
  icon: string;
  danger?: boolean;
}
</script>

<script setup lang="ts">
// The menu of the sheet's «⋮» and «+»: beside what opened it on a wide screen, and coming up from the bottom on a
// phone, with its title and Cancel. Each option says what it does with its icon and its words; picking one closes it,
// and what was picked is said once the menu is gone: moving its row while it closes would leave its focus trap behind,
// holding the keyboard on an invisible «Remove».
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonItem, IonLabel, IonList, IonModal, IonPopover } from '@ionic/vue';

import { usePhone } from '../../../../base/frontend/lib/phone';

defineProps<{
  title: string;
  options: readonly SheetMenuOption[];
  /** Its hooks: `<testid>-<option id>`, `-title` and `-cancel`. */
  testid: string;
  /** The tap that opened it, which a wide screen places it beside. */
  event?: Event;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ pick: [id: string] }>();
const phone = usePhone();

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
    :is="phone ? IonModal : IonPopover"
    class="sheet-menu"
    :class="{ 'sheet-menu--sheet': phone }"
    :is-open="open"
    :event="phone ? undefined : event"
    :breakpoints="phone ? [0, 1] : undefined"
    :initial-breakpoint="phone ? 1 : undefined"
    :handle="phone ? true : undefined"
    alignment="end"
    @did-dismiss="dismissed"
  >
    <p
      v-if="phone"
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
      </ion-item>
    </ion-list>
    <ion-button
      v-if="phone"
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

<style scoped>
.sheet-menu--sheet {
  --height: auto;
}
.sheet-menu__title {
  margin: 0;
  padding: 16px 20px 4px;
  color: var(--ep-text-muted);
  font-size: 13px;
  font-weight: 650;
}
.sheet-menu__list {
  padding: 4px 0;
}
.sheet-menu__item {
  --min-height: 44px;
}
.sheet-menu__item--danger {
  --color: var(--ep-danger-text, var(--ion-color-danger));
}
.sheet-menu__cancel {
  margin: 8px 16px 16px;
}
</style>
