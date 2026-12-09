<script setup lang="ts">
// The two fields of a choice in the menu's builder (COMBO-F06): the product, searched in the catalogue, and its
// supplement, named in the business's currency. What the server refused of each is said under it and goes as soon as it
// changes; the other keeps its own. The course lays them out (its class) and puts its buttons beside them (the slot).
import { Combo, type ComboOption, type FormModalError, type Money, MoneyInput, useFormRefusal } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { computed, useTemplateRef, watch } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { searchProducts } from '../lib/pickers';

const props = defineProps<{
  /** Prefix of the hooks: `<testid>-picker` and `<testid>-delta`. */
  testid: string;
  /** The business's currency; nothing until it answers. */
  money: Money | undefined;
  /** The refusal of the last save. */
  error: FormModalError | null;
  /** A save was tried: an amount that cannot be read says so. */
  tried: boolean;
}>();
const article = defineModel<ComboOption | null>('article', { required: true });
const delta = defineModel<string>('delta', { required: true });

const t = useT();
const locale = useLocale();
const client = useLiveClient();
const searchArticles = computed(() => searchProducts(client, locale.value, props.money));

const { fieldErrors, sayItAllAgain } = useFormRefusal(useTemplateRef('fields'), () => props.error);
/** Each try brings a refusal of its own, though it says the same as the last one. */
watch(() => props.error, sayItAllAgain);
const articleError = computed(() => fieldErrors.value.product_id || fieldErrors.value.new_product_id || fieldErrors.value.product || undefined);
</script>

<template>
  <div ref="fields">
    <Combo
      v-model="article"
      :testid="`${testid}-picker`"
      :search="searchArticles"
      :label="t('combo.choices.picker')"
      :placeholder="t('combo.choices.pickerPlaceholder')"
      :error-text="articleError"
    />
    <MoneyInput
      v-model="delta"
      signed
      :testid="`${testid}-delta`"
      :money="money"
      :label="money ? t('combo.choices.deltaIn', { currency: money.currency }) : t('combo.choices.delta')"
      :error-text="fieldErrors.price_delta"
      :show-error="tried"
    />
    <slot />
  </div>
</template>
