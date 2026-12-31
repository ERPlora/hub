<script setup lang="ts">
// The business's own fields on the sheet of a record that takes them, read-only: each by its name with its value as a
// person reads it, a dash without one.
import { useBaseI18n } from '../lib/i18n';
import { customFieldText } from '../lib/custom-fields';
import type { CustomFieldValueOut } from '../operations/custom_fields';

withDefaults(defineProps<{ fields: readonly CustomFieldValueOut[]; testid?: string }>(), { testid: 'custom-field-facts' });

const { t, locale } = useBaseI18n();
</script>

<template>
  <section
    v-if="fields.length"
    :data-testid="testid"
  >
    <h3>{{ t('base.customFields.title') }}</h3>
    <dl class="custom-field-facts">
      <div
        v-for="field in fields"
        :key="field.field_id"
        class="custom-field-facts__item"
      >
        <dt>{{ field.name }}</dt>
        <dd>{{ customFieldText(field, locale, t) }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
h3 {
  margin: 0.75rem 0 0.25rem;
  font-size: 1rem;
}

.custom-field-facts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: 0.25rem 0.75rem;
  margin: 0.5rem 0;
}

.custom-field-facts dt {
  font-size: 0.72rem;
  text-transform: uppercase;
  opacity: 0.6;
}

.custom-field-facts dd {
  margin: 0 0 0.4rem;
  font-weight: 600;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
</style>
