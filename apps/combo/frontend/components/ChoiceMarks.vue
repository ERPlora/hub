<script setup lang="ts">
// What a choice's row says about it, after its name and its supplement: why the till does not offer it (sold out here,
// or what Inventory lacks) and «Always on the menu» when it does not change from one day to the next (COMBO-F19).
import { StatusPill } from '@erplora/ui/components';

import { useT } from '../composables/useT';
import type { OptionOut } from '../../../../frontend/generated/operation-types/combo';

/** Sold out, here or in Inventory (INVENTORY-F29): it comes back, a warning; the rest needs fixing. */
const SOLD_OUT: ReadonlySet<OptionOut['status']> = new Set(['sold_out', 'product_sold_out']);

defineProps<{ choice: OptionOut }>();

const t = useT();
</script>

<template>
  <StatusPill
    v-if="choice.status !== 'offered'"
    size="sm"
    :tone="SOLD_OUT.has(choice.status) ? 'warning' : 'danger'"
    :label="t(`combo.choices.status.${choice.status}`)"
    :data-testid="`combo-choice-${choice.id}-status`"
  />
  <StatusPill
    v-if="choice.always_on_menu"
    size="sm"
    tone="info"
    icon="ion:pin"
    :label="t('combo.choices.alwaysOnMenu')"
    :data-testid="`combo-choice-${choice.id}-always`"
  />
</template>
