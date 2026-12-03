<script setup lang="ts">
// A quote's date (today unless chosen) and how long it is valid (none chosen: 30 days after its date, the server's),
// under its number in the head of its sheet; once it can no longer change they read as the paper prints them.
import { DateField } from '@erplora/ui/components';

import { useLocale } from '../composables/useT';
import { formatDate } from '../lib/format';

withDefaults(
  defineProps<{
    /** The business's today, which the date reads while none is chosen. */
    today: string;
    readonly?: boolean;
    errors?: Readonly<Record<string, string>>;
  }>(),
  { readonly: false, errors: () => ({}) },
);

const date = defineModel<string>('date', { required: true });
const validUntil = defineModel<string>('validUntil', { required: true });
const locale = useLocale();
</script>

<template>
  <dt>{{ $t('invoice.quotes.form.date') }}</dt>
  <dd
    v-if="readonly"
    data-testid="sheet-date"
  >
    {{ formatDate(date, locale) }}
  </dd>
  <dd v-else>
    <DateField
      testid="sheet-date"
      name="date"
      compact
      required
      :label="$t('invoice.quotes.form.date')"
      :model-value="date || today"
      :error-text="errors.date"
      @update:model-value="date = $event"
    />
  </dd>
  <dt>{{ $t('invoice.quotes.form.validUntil') }}</dt>
  <dd
    v-if="readonly"
    data-testid="sheet-valid-until"
  >
    {{ formatDate(validUntil, locale) }}
  </dd>
  <dd v-else>
    <DateField
      v-model="validUntil"
      testid="sheet-valid-until"
      name="valid_until"
      compact
      :label="$t('invoice.quotes.form.validUntil')"
      :placeholder="$t('invoice.sheet.validDefault')"
      :min="date || today"
      :error-text="errors.valid_until"
    />
  </dd>
</template>
