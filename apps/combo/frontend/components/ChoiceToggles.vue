<script setup lang="ts">
// The one-tap switches of a choice, for whoever manages the menus: «Sold out» / «Available» (COMBO-F12) and the
// «Always on the menu» pin (COMBO-F19), filled while it is on. Each emits the change; the course sends it and says a
// refusal.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useT } from '../composables/useT';
import type { OptionOut } from '../operations';
import type { OptionPatchIn } from '../operations-choices';

defineProps<{ choice: OptionOut }>();
const emit = defineEmits<{ change: [change: OptionPatchIn] }>();

const t = useT();
const always = computed(() => t('combo.choices.alwaysOnMenu'));
</script>

<template>
  <ion-button
    fill="outline"
    size="small"
    :data-testid="`combo-choice-${choice.id}-availability`"
    @click="emit('change', { id: choice.id, is_available: !choice.is_available })"
  >
    {{ choice.is_available ? $t('combo.choices.markSoldOut') : $t('combo.choices.markAvailable') }}
  </ion-button>
  <ion-button
    fill="clear"
    size="small"
    :color="choice.always_on_menu ? 'primary' : undefined"
    :data-testid="`combo-choice-${choice.id}-always-toggle`"
    :aria-pressed="String(choice.always_on_menu)"
    v-bind="{ 'aria-label': always, title: always }"
    @click="emit('change', { id: choice.id, always_on_menu: !choice.always_on_menu })"
  >
    <HubIcon
      slot="icon-only"
      :name="choice.always_on_menu ? 'ion:pin' : 'ion:pin-outline'"
    />
  </ion-button>
</template>
