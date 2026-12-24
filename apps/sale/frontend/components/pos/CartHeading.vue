<script setup lang="ts">
// The heading of the check. The title: a borderless field («New check») that sends a changed title up
// when it is left and takes the lines a long one asks for, and a pencil that focuses it. The context chips: the table (SALE-F19; Tables tells
// it), «Online order» when a customer's order from their phone opened it, the customer, «Served by …»
// (who the next lines are sealed with; «me» = whoever is signed in; a
// tap opens the picker), «Customer required» when the business demands one and there is none (a tap
// asks for it), and «Check without table or customer» when there is nothing to show.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonChip } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';

import { useT } from '../../composables/useT';

const props = defineProps<{
  label: string;
  customerName: string | null;
  /** The professional of the check; `null` = whoever is signed in. */
  staffId: string | null;
  staffName: string | null;
  needsCustomer: boolean;
  /** The number of the check's table (SALE-F19); `null` at none or without Tables. */
  tableNumber?: string | null;
  /** A customer's order from their phone opened the check (ONLINE_ORDER-F08). */
  online?: boolean;
}>();
const emit = defineEmits<{ rename: [label: string]; staff: []; askCustomer: [] }>();

const t = useT();
const field = useTemplateRef<HTMLTextAreaElement>('field');

const served = computed(() => {
  const name = props.staffName ?? (props.staffId ? t('sale.pos.staffAssigned') : t('sale.pos.staffMe'));
  return t('sale.pos.servedBy', { name });
});

function onChange(): void {
  const next = (field.value?.value ?? '').replace(/\s+/g, ' ').trim();
  if (next !== props.label) emit('rename', next);
}

function edit(): void {
  field.value?.focus();
  field.value?.select();
}
</script>

<template>
  <div class="pos-heading">
    <div class="pos-heading__title">
      <textarea
        ref="field"
        class="pos-heading__input"
        data-testid="pos-check-title"
        rows="1"
        maxlength="120"
        :value="label"
        :placeholder="$t('sale.pos.newCheckTitle')"
        :aria-label="$t('sale.pos.checkTitleLabel')"
        @change="onChange"
        @keydown.enter.prevent="field?.blur()"
      />
      <ion-button
        fill="clear"
        class="pos-heading__edit"
        data-testid="pos-check-title-edit"
        :title="$t('sale.pos.editCheckTitle')"
        :aria-label="$t('sale.pos.editCheckTitle')"
        @click="edit"
      >
        <HubIcon
          slot="icon-only"
          name="ion:create-outline"
        />
      </ion-button>
    </div>
    <div class="pos-heading__context">
      <ion-chip
        v-if="tableNumber"
        class="pos-chip"
        data-testid="pos-table-chip"
      >
        <HubIcon name="ion:grid-outline" />
        <span>{{ $t('sale.pos.table.chip', { number: tableNumber }) }}</span>
      </ion-chip>
      <ion-chip
        v-if="online"
        class="pos-chip"
        data-testid="pos-online-chip"
      >
        <HubIcon name="ion:phone-portrait-outline" />
        <span>{{ $t('sale.pos.onlineOrder') }}</span>
      </ion-chip>
      <ion-chip
        v-if="customerName"
        class="pos-chip"
        data-testid="pos-customer-chip"
      >
        <HubIcon name="ion:person-outline" />
        <span>{{ customerName }}</span>
      </ion-chip>
      <ion-chip
        class="pos-chip pos-chip--button"
        data-testid="pos-staff-chip"
        :title="$t('sale.pos.staffPickerTitle')"
        :aria-label="`${$t('sale.pos.staffPickerTitle')}: ${served}`"
        @click="emit('staff')"
      >
        <HubIcon name="ion:person-circle-outline" />
        <span>{{ served }}</span>
      </ion-chip>
      <ion-chip
        v-if="needsCustomer"
        class="pos-chip pos-chip--button pos-chip--warning"
        data-testid="pos-needs-customer"
        :title="$t('sale.pos.customerRequiredCharge')"
        :aria-label="$t('sale.pos.customerRequiredCharge')"
        @click="emit('askCustomer')"
      >
        <HubIcon name="ion:person-add-outline" />
        <span>{{ $t('sale.pos.customerRequiredShort') }}</span>
      </ion-chip>
      <span
        v-if="!tableNumber && !customerName && !needsCustomer"
        class="pos-heading__empty"
        data-testid="pos-check-context-empty"
      >{{ $t('sale.pos.noCheckContext') }}</span>
    </div>
  </div>
</template>

<style scoped>
.pos-heading {
  padding: 0.62rem 0.8rem;
  border-bottom: 1px solid var(--ep-border);
}
.pos-heading__title {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
.pos-heading__input {
  flex: 1;
  field-sizing: content;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  overflow-wrap: break-word;
  resize: none;
  font: inherit;
  font-size: 1rem;
  font-weight: 750;
  color: var(--ion-text-color);
  background: transparent;
  border: none;
  outline: none;
}
.pos-heading__edit {
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
  margin: 0;
  font-size: 1.05rem;
  --color: var(--ion-color-medium);
}
@media (pointer: coarse) {
  .pos-heading__edit {
    min-width: 44px;
    min-height: 44px;
  }
}
.pos-heading__context {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.35rem;
}
.pos-chip {
  min-height: 1.75rem;
  margin: 0;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--ion-text-color);
  background: var(--ep-surface-muted);
  border: 1px solid var(--ep-border);
}
.pos-chip--button {
  cursor: pointer;
}
.pos-chip--warning {
  font-weight: 700;
  color: var(--ep-warning-text);
  background: var(--ep-warning-tint);
  border-color: var(--ion-color-warning);
}
.pos-heading__empty {
  font-size: 0.72rem;
  color: var(--ion-color-medium);
}
</style>
