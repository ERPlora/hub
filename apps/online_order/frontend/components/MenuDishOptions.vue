<script setup lang="ts">
// The options of a dish picked in a set menu (ONLINE_ORDER-F04), under its course on the table's page: the dish's name and
// each of its groups as a dish sold on its own shows them; while they load, a line that says so; when they could not be
// read, the error with «Retry». A dish whose product has no groups shows nothing.
import { InlineFeedback, type Money } from '@erplora/ui/components';
import { IonButton, IonSpinner } from '@ionic/vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import type { DishGroups } from '../../../sale/frontend/composables/pos/useDishGroups';
import type { Choice } from '../../../sale/frontend/lib/modifierChoice';
import ChoicePicker, { type PickGroup } from './ChoicePicker.vue';

defineProps<{ dish: { id: string; name: string }; groups: DishGroups<PickGroup>; choice: Choice; money: Money | undefined }>();
defineEmits<{ tap: [group: PickGroup, optionId: string]; less: [optionId: string]; retry: [] }>();

const { t } = useBaseI18n();
</script>

<template>
  <section
    v-if="groups.state !== 'ready' || groups.groups.length"
    :aria-label="dish.name"
    :data-testid="`oo-menu-dish-options-${dish.id}`"
  >
    <p>
      <strong>{{ dish.name }}</strong>
    </p>
    <p
      v-if="groups.state === 'loading'"
      role="status"
      :data-testid="`oo-menu-dish-options-loading-${dish.id}`"
    >
      <ion-spinner name="crescent" />
      {{ t('online_order.menu.loadingOptions') }}
    </p>
    <InlineFeedback
      v-else-if="groups.state === 'error'"
      tone="danger"
      role="alert"
      :data-testid="`oo-menu-dish-options-error-${dish.id}`"
    >
      {{ t('online_order.menu.optionsError') }}
      <template #actions>
        <ion-button
          fill="clear"
          :data-testid="`oo-menu-dish-options-retry-${dish.id}`"
          @click="$emit('retry')"
        >
          {{ t('online_order.menu.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <template v-else>
      <ChoicePicker
        v-for="group in groups.groups"
        :key="group.id"
        :group="group"
        :choice="choice"
        :money="money"
        @tap="(id) => $emit('tap', group, id)"
        @less="(id) => $emit('less', id)"
      />
    </template>
  </section>
</template>
