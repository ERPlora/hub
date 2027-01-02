<script setup lang="ts">
import { FloorPartyChoice, FormModal } from '@erplora/ui/components';
import { computed, ref } from 'vue';

import { usePartyLines } from '../composables/usePartyLines';
import type { TableOut } from '../../../../frontend/generated/operation-types/table';

const props = defineProps<{
  table: TableOut | null;
  timeZone: string;
  /** Whether the write of the choice is on its way. */
  pending?: boolean;
}>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ pick: [choice: string] }>();

const { partiesAt } = usePartyLines(() => props.timeZone);
const parties = computed(() => partiesAt(props.table));
const picked = ref<string>();

function pick(choice: string): void {
  picked.value = choice;
  emit('pick', choice);
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="table-party"
    size="sm"
    :title="$t('table.sheet.title', { number: table?.number ?? '' })"
    :pending="pending"
    readonly
  >
    <FloorPartyChoice
      :question="$t('table.sheet.whoseParty')"
      :parties="parties"
      :walk-in="$t('table.sheet.walkIn')"
      testid="table-party"
      :pending="pending ? picked : undefined"
      @pick="pick"
    />
  </FormModal>
</template>
