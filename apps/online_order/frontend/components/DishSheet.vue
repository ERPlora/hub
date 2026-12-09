<script setup lang="ts">
// What a customer reads on opening a dish or a set menu of their table's menu, and how they add it to their order: its
// photo, what it is, its allergens and price, each group of what goes with it (a dish's options, a set menu's courses)
// to pick from, how many and a note for the kitchen. «Add» waits until each group has what it asks; its price is the
// menu's as the page shows it, and the server prices the order again. A dish sold by a measure says what its price is
// for («€32.00 / kg») and its quantity is typed in its unit, as the till sells it (0.5 kg).
import { AllergenRow, FormModal, formatMoney, InlineFeedback, type Money, QuantityStepper } from '@erplora/ui/components';
import { IonButton, IonImg, IonInput, IonItem, IonLabel, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { perUnitPrice } from '../../../sale/frontend/lib/format';
import { addedCents, type Choice, choose, missingGroup, unchoose } from '../../../sale/frontend/lib/modifierChoice';
import { amountOf, type BasketPick, MAX_MEASURE, MAX_QUANTITY, PORTION_UNIT } from '../lib/basket';
import type { MeasureOut } from '../operations/measures';
import ChoicePicker, { type PickGroup } from './ChoicePicker.vue';

export interface OpenedDish extends MeasureOut {
  name: string;
  description: string;
  price: number;
  image_url: string;
  allergens: string[];
}

/** What the customer adds: what they picked, how many and their note. */
export interface Added {
  picks: BasketPick[];
  quantity: number;
  notes: string;
}

const props = defineProps<{
  dish: OpenedDish;
  groups: PickGroup[];
  money: Money | undefined;
  loading?: boolean;
  error?: boolean;
}>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ retry: []; add: [added: Added] }>();

const { t, locale } = useBaseI18n();
const photo = computed(() => ownImageUrl(props.dish.image_url));

const choice = ref<Choice>({ picks: [], refused: null });
const quantity = ref(1);
const notes = ref('');
watch(open, (opened) => {
  if (!opened) return;
  choice.value = { picks: [], refused: null };
  quantity.value = 1;
  notes.value = '';
});

const ready = computed(() => !props.loading && !props.error && !missingGroup(props.groups, choice.value));
const measured = computed(() => props.dish.unit !== PORTION_UNIT);
const price = computed(() =>
  amountOf(props.dish.price + addedCents(props.groups, choice.value), quantity.value, props.dish.price_ratio),
);
const priceText = computed(() =>
  perUnitPrice(formatMoney(props.dish.price, locale.value, props.money), props.dish, locale.value),
);

function add(): void {
  const byId = new Map(props.groups.flatMap((group) => group.options.map((option) => [option.id, option] as const)));
  const picks = choice.value.picks.map((id) => ({ id, name: byId.get(id)!.name, price_delta: byId.get(id)!.price_delta }));
  emit('add', { picks, quantity: quantity.value, notes: notes.value.trim() });
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="dish.name"
    :submit-label="t('online_order.order.add', { price: formatMoney(price, locale, money) })"
    :submit-disabled="!ready"
    size="md"
    testid="oo-menu-sheet"
    @submit="add"
  >
    <div>
      <ion-img
        v-if="photo"
        :src="photo"
        :alt="t('online_order.menu.photo', { name: dish.name })"
      />
      <!-- The sheet opens here, on what the dish is: a field focused on opening would raise a phone's keyboard. -->
      <div
        data-autofocus
        tabindex="-1"
        data-testid="oo-dish-about"
      >
        <p v-if="dish.description">
          {{ dish.description }}
        </p>
        <AllergenRow :codes="dish.allergens" />
        <p>
          <strong>{{ priceText }}</strong>
        </p>
      </div>
      <p
        v-if="loading"
        role="status"
      >
        <ion-spinner name="crescent" />
        {{ t('online_order.menu.loadingOptions') }}
      </p>
      <InlineFeedback
        v-else-if="error"
        tone="danger"
        role="alert"
        data-testid="oo-menu-options-error"
      >
        {{ t('online_order.menu.optionsError') }}
        <template #actions>
          <ion-button
            fill="clear"
            data-testid="oo-menu-options-retry"
            @click="$emit('retry')"
          >
            {{ t('online_order.menu.retry') }}
          </ion-button>
        </template>
      </InlineFeedback>
      <ChoicePicker
        v-for="group in groups"
        :key="group.id"
        :group="group"
        :choice="choice"
        :money="money"
        @tap="(id) => (choice = choose(choice, group, id))"
        @less="(id) => (choice = unchoose(choice, id))"
      />
      <ion-item lines="none">
        <ion-label>{{ t('online_order.order.quantity') }}</ion-label>
        <QuantityStepper
          :quantity="quantity"
          :unit="dish.unit"
          :decimals="measured"
          :min="measured ? Number(dish.step) : 1"
          :max="measured ? MAX_MEASURE : MAX_QUANTITY"
          :label="t('online_order.order.quantity')"
          testid="oo-dish-qty"
          @change="quantity = Number($event)"
        />
      </ion-item>
      <ion-item lines="none">
        <ion-input
          :label="t('online_order.order.note')"
          label-placement="stacked"
          :maxlength="200"
          :value="notes"
          data-testid="oo-dish-note"
          @ion-input="notes = String($event.detail.value ?? '')"
        />
      </ion-item>
    </div>
  </FormModal>
</template>
