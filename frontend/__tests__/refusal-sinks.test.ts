// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { hubFile, scan } from './form-modal-field-names';
import { saidByTheForms } from './refusal-sinks';

const PAGE = 'apps/x/frontend/pages/XPage.vue';
const page = (template: string, script: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;

describe('saidByTheForms: what a form that is no window paints its refusal from (hub#3322)', () => {
  it('is the fieldErrors taken from useFormRefusal, under the name the script gives them', () => {
    expect(saidByTheForms("const { fieldErrors, showsError } = useFormRefusal(useTemplateRef('body'), error);")).toEqual(['fieldErrors']);
    expect(saidByTheForms("const { fieldErrors: errors } = useFormRefusal(useTemplateRef('f'), () => props.error);")).toEqual(['errors']);
  });

  it('is a computed value read from them, also of two refusals at once', () => {
    const script = [
      'const saved = useFormRefusal(pane, update.error);',
      'const confirmed = useFormRefusal(pane, confirm.error);',
      'const errors = computed(() => ({ ...saved.fieldErrors.value, ...confirmed.fieldErrors.value }));',
      'const total = computed(() => rows.value.length);',
    ].join('\n');
    expect(saidByTheForms(script)).toEqual(['errors']);
  });

  it('is nothing in a script without one, nor when it only takes the rest', () => {
    expect(saidByTheForms('const { fieldErrors } = useRefusal(refused);')).toEqual([]);
    expect(saidByTheForms("const { showsError } = useFormRefusal(useTemplateRef('body'), error);")).toEqual([]);
  });
});

describe('scan: the fields of a form that is no window carry their name too (hub#3322)', () => {
  const script = "import XForm from '../components/XForm.vue';\nconst { fieldErrors: errors } = useFormRefusal(useTemplateRef('f'), save.error);";

  it('sees an amount without its name in the page, and in the form component the page hands its reasons to', () => {
    const files: Record<string, string> = {
      [PAGE]: page('<form ref="f"><MoneyInput :error-text="errors.total" /><XForm :errors="errors" /></form>', script),
      'apps/x/frontend/components/XForm.vue': '<template>\n  <ion-input name="name" :error-text="errors.name" />\n  <MoneyInput :error-text="errors.price" />\n</template>\n',
    };
    expect(scan(PAGE, (file) => files[file])).toEqual([
      `${PAGE}:7: <MoneyInput> paints errors.total without name="total"`,
      'apps/x/frontend/components/XForm.vue:3: <MoneyInput> paints errors.price without name="price"',
    ]);
  });

  it('lets through the fields that carry it', () => {
    const files: Record<string, string> = { [PAGE]: page('<form ref="f"><MoneyInput name="total" :error-text="errors.total" /></form>', script) };
    expect(scan(PAGE, (file) => files[file])).toEqual([]);
  });

  it('takes no translation key for the refusal (`website.fields.hours` beside a refusal named `fields`)', () => {
    const named = "const { fieldErrors: fields } = useFormRefusal(useTemplateRef('f'), save.error);";
    const files: Record<string, string> = { [PAGE]: page(`<form ref="f"><ion-toggle>{{ $t('website.fields.hours') }}</ion-toggle></form>`, named) };
    expect(scan(PAGE, (file) => files[file])).toEqual([]);
  });

  it('reads the real ones: a customer’s card, from its page', () => {
    const source = hubFile('apps/customer/frontend/pages/CustomerDetailPage.vue') ?? '';
    expect(saidByTheForms(source)).toEqual(['refused', 'errors']);
  });

  it('follows the reasons a page takes and hands on without those of a field filled in since', () => {
    const script = 'const { fieldErrors: refused } = useFormRefusal(form, toSave.refusal);\nconst errors = computed(() => toSave.stillMissing(refused.value));';
    expect(saidByTheForms(script)).toEqual(['refused', 'errors']);
  });
});
