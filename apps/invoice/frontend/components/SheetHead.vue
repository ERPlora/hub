<script setup lang="ts">
// The head of the sheet, as the paper prints it: the business on the left and, on the right, «Quote», its number (a new
// quote takes it when it is saved), its date (today unless chosen) and how long it is valid (none chosen: 30 days after
// its date, the server's).
import { DateField } from '@erplora/ui/components';

import { useLocale } from '../composables/useT';
import { formatDate } from '../lib/format';
import './quote-sheet.css';

withDefaults(
  defineProps<{
    brand: string;
    /** Its number; empty while it is new. */
    number: string;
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
  <header class="sheet-head">
    <p
      class="sheet-head__brand"
      data-testid="sheet-brand"
    >
      {{ brand }}
    </p>
    <div class="sheet-head__doc">
      <h2
        class="sheet-head__title"
        data-testid="sheet-heading"
      >
        {{ $t('invoice.sheet.heading') }}
      </h2>
      <dl class="sheet-head__meta">
        <dt>{{ $t('invoice.paper.number') }}</dt>
        <dd data-testid="sheet-number">
          {{ number || '—' }}
        </dd>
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
      </dl>
    </div>
  </header>
</template>
