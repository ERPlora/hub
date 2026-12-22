<script setup lang="ts">
// The options sheet of the till (SALE-F11; Modifiers' MODIFIER-F06): the product's name; each group with its
// rule («Choose N», «Up to N», «Optional») and its options with their supplement when it is not zero (with its
// sign); the defaults already chosen; a counter where an option may repeat. «Add · <price>» previews the price
// (the server values the line); while a required group is short it says «Choose an option to continue» and a
// tap marks that group, and brings it into view, instead of adding. A tap at a full group's ceiling is answered, naming the group. The
// ids go up in the order they were chosen; the server's refusal is read over the button.
import { AllergenRow } from '@erplora/ui/components';
import { vNativeAria } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, useTemplateRef, watch } from 'vue';

import type { ProductOut } from '../../../../inventory/frontend/operations/products';
import type { TargetGroupOut } from '../../../../modifier/frontend/operations';
import { useSheetChoice } from '../../composables/pos/useSheetChoice';
import { useLocale, useT } from '../../composables/useT';
import { formatMoney, useBusinessMoney } from '../../lib/format';
import { addedCents, chosenIds, missingGroup } from '../../lib/modifierChoice';
import { bringPointedIntoView } from '../../lib/pointedIntoView';
import ChoiceGroupSection, { modifierSections } from './ChoiceGroupSection.vue';
import PosSheet from './PosSheet.vue';
import PosSheetRefusal from './PosSheetRefusal.vue';

const props = defineProps<{
  product: Pick<ProductOut, 'id' | 'name' | 'price' | 'allergens'> | null;
  groups: readonly TargetGroupOut[];
  pending: boolean;
  error: string | null;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ add: [optionIds: string[]] }>();

const t = useT();
const locale = useLocale();
const business = useBusinessMoney();

const { choice, attention, start, tap, less } = useSheetChoice();

watch(
  () => [open.value, props.groups] as const,
  ([isOpen]) => {
    if (isOpen) start(props.groups);
  },
  { immediate: true },
);

const missing = computed(() => missingGroup(props.groups, choice.value));
const price = computed(() => formatMoney((props.product?.price ?? 0) + addedCents(props.groups, choice.value), locale.value, business.value));

const sections = computed(() => modifierSections(props.groups));
const choices = useTemplateRef<HTMLElement>('choices');

function add(): void {
  if (missing.value) {
    attention.value = missing.value.id;
    void bringPointedIntoView(choices.value);
    return;
  }
  emit('add', chosenIds(choice.value));
}
</script>

<template>
  <PosSheet
    v-model:open="open"
    wide
    :title="product?.name ?? ''"
    testid="pos-options"
  >
    <AllergenRow
      :codes="product?.allergens ?? []"
      testid="pos-options-allergens"
    />
    <div ref="choices">
      <ChoiceGroupSection
        v-for="group in sections"
        :key="group.id"
        kind="options"
        :group="group"
        :choice="choice"
        :attention="attention"
        @tap="tap(group, $event)"
        @less="less"
      />
    </div>
    <template #foot>
      <div class="pos-sheet-foot">
        <PosSheetRefusal
          :error="error"
          testid="pos-options-error"
          :holds="choice"
        />
        <ion-button
          v-native-aria="{ 'aria-disabled': missing ? 'true' : undefined }"
          expand="block"
          class="pos-sheet-confirm"
          :class="{ 'pos-options__add--waiting': !!missing }"
          :disabled="pending"
          data-testid="pos-options-add"
          @click="add"
        >
          {{ missing ? t('sale.pos.options.chooseToContinue') : t('sale.pos.options.add', { price }) }}
        </ion-button>
      </div>
    </template>
  </PosSheet>
</template>

<style scoped>
.pos-options__add--waiting {
  opacity: 0.75;
}
</style>
