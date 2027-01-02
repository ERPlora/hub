<script setup lang="ts">
import { Combo, type ComboOption, FormModal } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, ref } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { formatMoney, useBusinessMoney } from '../../../../base/frontend/lib/money';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { CandidateOut, ChargeOut } from '../../../../frontend/generated/operation-types/expense';

const props = defineProps<{ charge: ChargeOut }>();
const open = defineModel<boolean>('open', { default: false });

const { t, locale } = useBaseI18n();
const money = useBusinessMoney();
const client = useLiveClient();
const linking = useCommand('expense.charge.link');
const chosen = ref<ComboOption | null>(null);
const mayClose = useUnsavedFormOnOpen('bank-link', () => chosen.value?.id ?? null, open);

const amount = (cents: number) => formatMoney(cents, locale.value, money.value);
const summary = computed(() =>
  [props.charge.description, formatDate(props.charge.date, locale.value), amount(props.charge.amount)].filter(Boolean).join(' · '));

function option(row: CandidateOut): ComboOption {
  const name = [row.supplier_name, row.number].filter(Boolean).join(' ') || row.file_name;
  const day = row.issue_date ? formatDate(row.issue_date, locale.value) : '';
  return { id: row.id, label: name, hint: [day, amount(row.total)].filter(Boolean).join(' · ') };
}

async function search(text: string): Promise<ComboOption[]> {
  const wanted = text.trim();
  const found = await client.api.call('expense.charge.candidates', { id: props.charge.id, ...(wanted ? { search: wanted } : {}) });
  return found.rows.map(option);
}

function choose(value: ComboOption | null): void {
  chosen.value = value;
  linking.error.value = null;
}

async function link(): Promise<void> {
  if (!chosen.value) return;
  try {
    await linking.run({ id: props.charge.id, expense_id: chosen.value.id });
  } catch {
    // The dialog keeps the refusal on top (`error`).
    return;
  }
  toastSuccess(t('expense.bank.linked'));
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="bank-link"
    :can-dismiss="mayClose"
    :title="$t('expense.bank.linkExpense')"
    :submit-label="$t('expense.bank.linkSubmit')"
    :pending="linking.pending.value"
    :error="linking.error.value"
    :submit-disabled="!chosen"
    :submit-hint="$t('expense.bank.linkHint')"
    @submit="link"
  >
    <p
      class="bank-link__charge"
      data-testid="bank-link-charge"
    >
      {{ summary }}
    </p>
    <Combo
      testid="bank-link-expense"
      :model-value="chosen"
      :search="search"
      :label="$t('expense.bank.linkField')"
      :placeholder="$t('expense.bank.linkPlaceholder')"
      :empty-label="$t('expense.bank.linkEmpty')"
      data-autofocus
      @update:model-value="choose"
    />
  </FormModal>
</template>

<style scoped>
.bank-link__charge {
  margin: 0;
  color: var(--ion-color-medium-shade, var(--ion-color-medium));
}
</style>
