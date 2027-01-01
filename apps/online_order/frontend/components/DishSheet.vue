<script setup lang="ts">
// What a customer reads on opening a dish or a set menu of their table's menu, and how they add it to their order: its
// photo, what it is, its allergens and price, each group of what goes with it (a dish's options, a set menu's courses)
// to pick from, how many and a note for the kitchen. «Add» waits until each group has what it asks; its price is the
// menu's as the page shows it, and the server prices the order again. A dish sold by a measure says what its price is
// for («€32.00 / kg») and its quantity is typed in its unit, as the till sells it (0.5 kg); one typed that reads two ways
// («1.250») stays as typed with both readings under it, and «Add» adds nothing until one is written. In a set menu, a
// dish picked whose product has options asks them right under its course, with the till's rules (SALE-F42): «Add» waits
// for them too. A dish taken off the menu since the page read it says so, and is not added.
import { AllergenRow, formatMoney, FormModal, InlineFeedback, missingOf, type Money, QuantityStepper } from '@erplora/ui/components';
import { IonButton, IonImg, IonInput, IonItem, IonLabel, IonSpinner } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { perUnitPrice } from '../../../sale/frontend/lib/format';
import type { DishGroups } from '../../../sale/frontend/composables/pos/useDishGroups';
import {
  type DishChoices,
  type DishCourse,
  dishChoice,
  type DishOptions,
  dishesCents,
  dishShort,
  type PickedDish,
  pickedDishes,
} from '../../../sale/frontend/lib/comboChoice';
import { addedCents, type Choice, choose, missingGroup, unchoose } from '../../../sale/frontend/lib/modifierChoice';
import { amountOf, type BasketPick, MAX_MEASURE, MAX_QUANTITY, PORTION_UNIT } from '../lib/basket';
import type { MenuItemOut } from '../../../../frontend/generated/operation-types/online_order';
import ChoicePicker, { type PickGroup } from './ChoicePicker.vue';
import MenuDishOptions from './MenuDishOptions.vue';

export interface OpenedDish extends Pick<MenuItemOut, 'unit' | 'step' | 'price_quantity' | 'pricing_unit' | 'price_ratio'> {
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
  /** The dish is no longer on the menu: there is nothing to read again. */
  gone?: boolean;
  /** A set menu's: the options of each dish's product, as read so far. */
  dishGroups?: (productId: string) => DishGroups<PickGroup> | null;
}>();
const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ retry: []; add: [added: Added]; want: [productIds: string[]]; retryDish: [productId: string] }>();

const { t, locale } = useBaseI18n();
const photo = computed(() => ownImageUrl(props.dish.image_url));

const choice = ref<Choice>({ picks: [], refused: null });
const dishChoices = ref<DishChoices>({});
const quantity = ref(1);
/** The quantity typed reads two ways: «Add» would go on with the one from before. */
let unsettled = false;
const notes = ref('');
watch(open, (opened) => {
  if (!opened) return;
  choice.value = { picks: [], refused: null };
  dishChoices.value = {};
  quantity.value = 1;
  notes.value = '';
});

const courses = computed<DishCourse[]>(() =>
  props.groups.map((group) => ({
    id: group.id,
    options: group.options.flatMap((option) =>
      option.product_id ? [{ id: option.id, product_id: option.product_id, product_name: option.name }] : [],
    ),
  })),
);
const dishes = computed(() => (props.dishGroups ? pickedDishes(courses.value, choice.value) : []));
function groupsOf(productId: string): readonly PickGroup[] | null {
  const read = props.dishGroups?.(productId);
  return read?.state === 'ready' ? read.groups : null;
}
const dishOptions = computed<DishOptions>(() => ({ groupsOf, choices: dishChoices.value }));
// A dish taken out (or swapped in a course of one) loses its options: picked again, it starts over.
watch(dishes, (picked) => {
  emit('want', picked.map((dish) => dish.product_id));
  const kept = new Set(picked.map((dish) => dish.id));
  dishChoices.value = Object.fromEntries(Object.entries(dishChoices.value).filter(([id]) => kept.has(id)));
});
/** The dish and the options of what was picked in it have been read. */
const ready = computed(() => !props.loading && !props.error && !props.gone && dishes.value.every((dish) => groupsOf(dish.product_id)));
/** The first group still short of its minimum, the dish's own or one of a dish picked in it. */
const short = computed(() => props.groups.find((group) => group === missingGroup(props.groups, choice.value)) ?? dishShort(dishes.value, dishOptions.value)?.group);
const missing = computed(() =>
  missingOf({ options: !short.value }, { options: t('online_order.order.choose', { name: short.value?.name ?? '' }) }),
);
const measured = computed(() => props.dish.unit !== PORTION_UNIT);
const price = computed(() =>
  amountOf(
    props.dish.price + addedCents(props.groups, choice.value) + dishesCents(dishes.value, dishOptions.value),
    quantity.value,
    props.dish.price_ratio,
  ),
);
const priceText = computed(() =>
  perUnitPrice(formatMoney(props.dish.price, locale.value, props.money), props.dish, locale.value),
);

function tapOption(dish: PickedDish, group: PickGroup, optionId: string): void {
  dishChoices.value = { ...dishChoices.value, [dish.id]: choose(dishChoice(dish, dishOptions.value), group, optionId) };
}

function lessOption(dish: PickedDish, optionId: string): void {
  dishChoices.value = { ...dishChoices.value, [dish.id]: unchoose(dishChoice(dish, dishOptions.value), optionId) };
}

function picksOf(groups: readonly PickGroup[], ids: readonly string[]): BasketPick[] {
  const byId = new Map(groups.flatMap((group) => group.options.map((option) => [option.id, option] as const)));
  return ids.map((id) => ({ id, name: byId.get(id)!.name, price_delta: byId.get(id)!.price_delta }));
}

function hold(holds: boolean): void {
  unsettled = holds;
}

function add(): void {
  if (unsettled) return;
  const picks = picksOf(props.groups, choice.value.picks).map((pick) => {
    const dish = dishes.value.find((one) => one.id === pick.id);
    const options = dish ? picksOf(groupsOf(dish.product_id) ?? [], dishChoice(dish, dishOptions.value).picks) : [];
    return options.length ? { ...pick, options } : pick;
  });
  emit('add', { picks, quantity: quantity.value, notes: notes.value.trim() });
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :title="dish.name"
    :submit-label="t('online_order.order.add', { price: formatMoney(price, locale, money) })"
    :missing="missing"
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
        <p
          v-if="dish.description"
          class="written-lines"
        >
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
        v-else-if="gone"
        answers
        tone="danger"
        role="alert"
        data-testid="oo-menu-dish-gone"
      >
        {{ t('online_order.menu.dishGone') }}
      </InlineFeedback>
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
      <template
        v-for="group in groups"
        :key="group.id"
      >
        <ChoicePicker
          :group="group"
          :choice="choice"
          :money="money"
          @tap="(id) => (choice = choose(choice, group, id))"
          @less="(id) => (choice = unchoose(choice, id))"
        />
        <MenuDishOptions
          v-for="picked in dishes.filter((one) => one.course === group.id)"
          :key="picked.id"
          :dish="picked"
          :groups="dishGroups?.(picked.product_id) ?? { state: 'loading' }"
          :choice="dishChoice(picked, dishOptions)"
          :money="money"
          @tap="(dishGroup, id) => tapOption(picked, dishGroup, id)"
          @less="(id) => lessOption(picked, id)"
          @retry="$emit('retryDish', picked.product_id)"
        />
      </template>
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
          @unsettled="hold"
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
