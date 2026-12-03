<script setup lang="ts">
// The head of the sheet, as the paper prints it: the business on the left and, on the right, «Quote», its number (a new
// quote takes it when it is saved), its date (today unless chosen) and how long it is valid (none chosen: 30 days after
// its date, the server's).
import { DateField } from '@erplora/ui/components';

import { useLocale } from '../composables/useT';
import { formatDate } from '../lib/format';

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

<style scoped>
.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 10px;
  border-bottom: 2px solid var(--sheet-accent);
}
.sheet-head__brand {
  margin: 0;
  color: var(--sheet-accent);
  font-size: 25px;
  font-weight: 750;
  line-height: 1.15;
}
.sheet-head__doc {
  text-align: right;
}
.sheet-head__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
.sheet-head__meta {
  display: grid;
  grid-template-columns: auto auto;
  align-items: center;
  justify-content: end;
  gap: 1px 10px;
  margin: 4px 0 0;
}
.sheet-head__meta dt {
  color: var(--sheet-ink-2);
}
.sheet-head__meta dd {
  margin: 0;
  min-width: 0;
}
@container sheet (max-width: 560px) {
  .sheet-head {
    flex-direction: column;
  }
  .sheet-head__doc {
    align-self: stretch;
    text-align: left;
  }
  .sheet-head__meta {
    justify-content: start;
  }
}
</style>
