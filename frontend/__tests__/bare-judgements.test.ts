// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { bareJudgements } from './bare-judgements';

/** A window of the hub as `bareJudgements` reads it, with `script` in its `<script setup>`. */
const windowOf = (script: string, error = 'error'): string =>
  `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n<FormModal v-model:open="open" :error="${error}" @submit="confirm" />\n</template>\n`;
const scanOf = (source: string): string[] => bareJudgements('apps/x/frontend/components/VoidModal.vue', () => source);

describe('bareJudgements: a reason a window judges by itself, handed to FormModal as a notice of no field (hub#3322)', () => {
  it('sees the reason a window says when one is missing, through the computed it hands FormModal', () => {
    const source = windowOf(
      "const missing = shallowRef(false);\nconst error = computed(() =>\n  missing.value ? { message: t('sale.void.reasonRequired') } : refusal(command.error.value, t('sale.void.failed')),\n);",
    );
    expect(scanOf(source)).toEqual([
      'apps/x/frontend/components/VoidModal.vue:4: hands FormModal its own reason sale.void.reasonRequired as a notice of no field: it stays until the next try, judged({ <field>: … }) names the field it is about',
    ]);
  });

  it('sees it written into a ref the window hands FormModal, inline in :error and through a chain of computed values', () => {
    const written = windowOf("const own = shallowRef<FormModalError | null>(null);\nfunction confirm() {\n  own.value = { message: t('x.nameRequired') };\n}", 'own');
    const inline = windowOf('', "missing ? { message: t('x.required') } : null");
    const chained = windowOf("const said = computed(() => (empty.value ? { message: t('x.required'), code: 'own' } : null));\nconst error = computed(() => said.value ?? null);");
    expect([scanOf(written), scanOf(inline), scanOf(chained)].map((found) => found.length)).toEqual([1, 1, 1]);
  });

  it('sees it written into a ref on a later line of the same statement, and nothing of the statement after it', () => {
    const own = 'const own = shallowRef<FormModalError | null>(null);\nfunction confirm() {\n';
    const later = windowOf(`${own}  own.value = name.value.trim()\n    ? null\n    : { message: t('x.nameRequired') };\n}`, 'own');
    const next = windowOf(`${own}  own.value = null;\n  toast({ message: t('x.done') });\n}`, 'own');
    expect([scanOf(later).length, scanOf(next).length]).toEqual([1, 0]);
  });

  it('lets through a reason that names its field, a refusal with its fields and a notice the window does not hand FormModal', () => {
    const judged = windowOf("const error = computed(() => judged({ reason: missing.value ? t('x.required') : undefined }) ?? refusal(command.error.value, t('x.failed')));");
    const fields = windowOf("const error = computed(() => (bad.value ? { message: t('x.bad'), fields: { name: t('x.bad') } } : null));");
    const toast = windowOf("const error = computed(() => refusal(command.error.value, t('x.failed')));\nfunction done() {\n  toast({ message: t('x.done') });\n}");
    expect([...scanOf(judged), ...scanOf(fields), ...scanOf(toast)]).toEqual([]);
  });
});
