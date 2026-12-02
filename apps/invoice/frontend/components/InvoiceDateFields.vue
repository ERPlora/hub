<script setup lang="ts">
// The «Date» and «Due date» of a manual invoice (INVOICE-F03, F35): the date shows today until another day before it is
// chosen (today again is none: the server dates it), and the due date is never before the date.
import { DateField } from '@erplora/ui/components';

withDefaults(
  defineProps<{
    /** Prefix of the hooks: `<testid>-issue-date` and `<testid>-due-date`. */
    testid: string;
    /** Today on the business's clock. */
    today: string;
    fieldErrors?: Readonly<Record<string, string>>;
  }>(),
  { fieldErrors: () => ({}) },
);

const issueDate = defineModel<string>('issueDate', { required: true });
const dueDate = defineModel<string>('dueDate', { required: true });
</script>

<template>
  <DateField
    :testid="`${testid}-issue-date`"
    name="issue_date"
    required
    :label="$t('invoice.create.issueDate')"
    :model-value="issueDate || today"
    :max="today"
    :error-text="fieldErrors.issue_date"
    @update:model-value="issueDate = $event === today ? '' : $event"
  />
  <DateField
    v-model="dueDate"
    :testid="`${testid}-due-date`"
    name="due_date"
    :label="$t('invoice.create.dueDate')"
    :min="issueDate || today"
    :error-text="fieldErrors.due_date"
  />
</template>
