<script setup lang="ts">
// One line of a table's menu: a dish or a set menu, with its photo when it has one, what it is, its allergens and its
// price, with what it is for when that is not one portion («€32.00 / kg»). The whole line is one touch, which opens it.
import { AllergenRow, formatMoney, type Money } from '@erplora/ui/components';
import { IonItem, IonLabel, IonNote, IonThumbnail } from '@ionic/vue';
import { computed } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { ownImageUrl } from '../../../../base/frontend/lib/own-image';
import { perUnitPrice } from '../../../sale/frontend/lib/format';
import { PORTION } from '../lib/basket';

const props = withDefaults(
  defineProps<{
    name: string;
    detail: string;
    price: number;
    imageUrl: string;
    allergens: string[];
    money: Money | undefined;
    testid: string;
    /** What the price is for: a portion unless said. */
    priceQuantity?: string;
    pricingUnit?: string;
  }>(),
  { priceQuantity: PORTION.price_quantity, pricingUnit: PORTION.pricing_unit },
);
defineEmits<{ open: [] }>();

const { t, locale } = useBaseI18n();
const photo = computed(() => ownImageUrl(props.imageUrl));
const priceText = computed(() =>
  perUnitPrice(
    formatMoney(props.price, locale.value, props.money),
    { price_quantity: props.priceQuantity, pricing_unit: props.pricingUnit },
    locale.value,
  ),
);
</script>

<template>
  <ion-item
    button
    detail
    :data-testid="testid"
    @click="$emit('open')"
  >
    <ion-thumbnail
      v-if="photo"
      slot="start"
    >
      <img
        :src="photo"
        :alt="t('online_order.menu.photo', { name })"
        loading="lazy"
      >
    </ion-thumbnail>
    <ion-label class="ion-text-wrap">
      <h3>{{ name }}</h3>
      <p
        v-if="detail"
        class="written-lines"
      >
        {{ detail }}
      </p>
      <AllergenRow :codes="allergens" />
    </ion-label>
    <ion-note slot="end">
      {{ priceText }}
    </ion-note>
  </ion-item>
</template>

