// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { paintedRaw } from './painted-refusals';

/** A form of the hub as `paintedRaw` reads it, with `script` in its `<script setup>`. */
const form = (template: string, script: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;
const scanOf = (source: string): string[] => paintedRaw('apps/x/frontend/components/QuickAdd.vue', () => source);

describe('paintedRaw: a field that paints a command’s refusal read raw (hub#3322)', () => {
  it('sees a quick add that paints the reason under a field from the command’s error, through a computed', () => {
    const source = form(
      '<form><ion-input name="phone" :error-text="quickErrors.phone" /></form>',
      "const create = useCommand('customer.customer.create');\nconst quickErrors = computed(() => refusalFields(create.error.value));",
    );
    expect(scanOf(source)).toEqual([
      'apps/x/frontend/components/QuickAdd.vue:7: <ion-input> paints quickErrors.phone from create.error raw: nothing takes it away once corrected, paint fieldErrors of useFormRefusal',
    ]);
  });

  it('sees it through a chain of computed values, straight in the template and handed to a form component as its errors', () => {
    const chained = form(
      '<ion-input :error-text="countedError" />',
      "const error = computed(() => refusal(command.error.value, t('failed')));\nconst countedError = computed(() => error.value?.fields?.closing_balance);",
    );
    const inline = form('<ion-input :error-text="save.error.value?.fields?.name" />', "const save = useCommand('website.site.update');");
    const handed = form('<CustomerForm :errors="errors" />', 'const errors = computed(() => refusalFields(update.error.value));');
    const destructured = form(
      '<ion-textarea :error-text="noteFieldError" />',
      "const { run: addNote, error: noteError } = useCommand('customer.note.add');\nconst noteFieldError = computed(() => refusalFields(noteError.value).content);",
    );
    expect([scanOf(chained), scanOf(inline), scanOf(handed), scanOf(destructured)].map((found) => found.length)).toEqual([1, 1, 1, 1]);
  });

  it('lets through what the common piece hands back, a FormModal slot’s fieldErrors and a list’s own filters', () => {
    const common = form(
      '<form ref="quickForm"><ion-input name="phone" :error-text="quickErrors.phone" /></form>',
      "const create = useCommand('customer.customer.create');\nconst { fieldErrors: quickErrors } = useFormRefusal(useTemplateRef('quickForm'), create.error);",
    );
    const slot = form('<FormModal :error="save.error.value"><template #default="{ fieldErrors }"><ion-input name="name" :error-text="fieldErrors.name" /></template></FormModal>', '');
    const list = form('<ion-input :error-text="refusedFilters.status" />', 'const { error } = useServerTable();\nconst refusedFilters = computed(() => error.value?.fields ?? {});');
    expect([...scanOf(common), ...scanOf(slot), ...scanOf(list)]).toEqual([]);
  });
});
