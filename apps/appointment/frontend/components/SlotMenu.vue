<script setup lang="ts">
// The choice at a free slot of the day grid for whoever may book and block time: «New appointment» or «Block this
// slot», opened right where the slot was tapped. Closing it chooses nothing.
import { HubIcon } from '@erplora/ui/shell';
import { IonItem, IonLabel, IonList, IonPopover } from '@ionic/vue';

import { useT } from '../composables/useT';

defineProps<{
  /** The tap on the slot; `null`: closed. */
  tap: Event | null;
  /** The slot: its time and professional. */
  label: string;
}>();

const emit = defineEmits<{ choose: [choice: 'book' | 'block']; close: [] }>();

const t = useT();
const CHOICES = [
  { id: 'book', icon: 'ion:calendar-outline', text: 'appointment.block.slotMenu.book' },
  { id: 'block', icon: 'ion:ban-outline', text: 'appointment.block.slotMenu.block' },
] as const;
</script>

<template>
  <ion-popover
    :is-open="tap !== null"
    :event="tap ?? undefined"
    :dismiss-on-select="true"
    @did-dismiss="emit('close')"
  >
    <ion-list
      lines="none"
      role="menu"
      data-testid="appointment-slot-menu"
      :aria-label="label"
    >
      <ion-item
        v-for="choice in CHOICES"
        :key="choice.id"
        button
        role="menuitem"
        :detail="false"
        :data-testid="`appointment-slot-menu-${choice.id}`"
        @click="emit('choose', choice.id)"
      >
        <HubIcon
          slot="start"
          :name="choice.icon"
        />
        <ion-label>{{ t(choice.text) }}</ion-label>
      </ion-item>
    </ion-list>
  </ion-popover>
</template>
