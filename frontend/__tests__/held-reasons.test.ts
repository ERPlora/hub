// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { heldReasons } from './held-reasons';

const FILE = 'apps/x/frontend/components/AmountModal.vue';
/** A composable of the hub that keeps the amount's reason in a ref, as the tips windows' `useAmountSave` did. */
const KEEPS = "export function useAmountSave() {\n  const amountError = shallowRef('');\n  const pending = false;\n  return { amountError, pending };\n}\n";

/** A window of the hub with `script` in its `<script setup>` and `fields` in FormModal's slot. */
const windowOf = (script: string, fields: string): string =>
  `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n<FormModal v-model:open="open" :error="error" @submit="save">\n<template #default="{ fieldErrors }">\n${fields}\n</template>\n</FormModal>\n</template>\n`;
const scanOf = (source: string): string[] =>
  heldReasons(FILE, (path) => (path === FILE ? source : path === 'apps/x/frontend/composables/useAmountSave.ts' ? KEEPS : undefined));
const count = (...sources: string[]): number[] => sources.map((source) => scanOf(source).length);

describe('heldReasons: a reason a form keeps in a ref of its own, painted under a field that does not take it away (hub#3322)', () => {
  it('sees the reason a composable of the hub keeps, taken away only when the window opens again', () => {
    const source = windowOf(
      "import { useAmountSave } from '../composables/useAmountSave';\nconst { amountError } = useAmountSave();\nwatch(open, () => {\n  amountError.value = '';\n});",
      '<MoneyInput v-model="amount" name="amount" :error-text="amountError ? $t(amountError) : fieldErrors.amount" />',
    );
    expect(scanOf(source)).toEqual([
      `${FILE}:12: <MoneyInput> paints amountError ? $t(amountError) : fieldErrors.amount from amountError, which keeps its reason until the next try: hand the reason to FormModal or useFormRefusal with judged({ <field>: … }), which takes it away once the field is corrected`,
    ]);
  });

  it('sees a ref of the form written on saving, painted straight, through a computed value and picked by a row', () => {
    const written = "const wrong = shallowRef('');\nfunction save() {\n  wrong.value = t('x.bad');\n}";
    const straight = windowOf(written, '<ion-input v-model="name" name="name" :error-text="wrong" />');
    const derived = windowOf(`${written}\nconst said = computed(() => wrong.value || undefined);`, '<ion-input v-model="name" name="name" :error-text="said" />');
    const byRow = windowOf(
      "const rowErrors = ref<Record<string, string>>({});",
      '<ion-input v-for="item in items" :key="item.id" v-model="item.qty" :error-text="rowErrors[item.id]" />',
    );
    expect(count(straight, derived, byRow)).toEqual([1, 1, 1]);
  });

  it('lets through a ref the form takes away on a change: in a watch of a field, in a function a field calls, inline in a field’s handler', () => {
    const watched = windowOf(
      "const taxMissing = ref(false);\nwatch(taxKey, (key) => {\n  if (key) taxMissing.value = false;\n});",
      `<TaxPicker v-model="taxKey" name="tax" :error-text="taxMissing ? $t('x.taxMissing') : fieldErrors.tax" />`,
    );
    const called = windowOf(
      "const lacks = shallowRef({});\nfunction typed(field, value) {\n  lacks.value = { ...lacks.value, [field]: undefined };\n}",
      `<ion-input name="name" :error-text="lacks.name ? $t(lacks.name) : undefined" @ion-input="typed('name', $event.detail.value)" />`,
    );
    const inline = windowOf(
      'const boxes = ref({});\nconst notWhole = computed(() => Object.keys(boxes.value));',
      `<DecimalInput :error-text="notWhole.length ? $t('x.whole') : undefined" @update:model-value="boxes = { ...boxes, a: $event }" />`,
    );
    const generic = windowOf(
      "const notPositive = ref(false);\nfunction set<K extends keyof Form>(key: K, value: Form[K]): void {\n  if (key === 'amount') notPositive.value = false;\n}\nfunction amountError(fieldErrors) {\n  return fieldErrors.amount || (notPositive.value ? t('x.notPositive') : undefined);\n}",
      `<MoneyInput name="amount" :error-text="amountError(fieldErrors)" @update:model-value="set('amount', $event)" />`,
    );
    expect(count(watched, called, inline, generic)).toEqual([0, 0, 0, 0]);
  });

  it('lets through a reason that also asks what the form holds now: a v-model’s value, what a field’s change writes, a defineModel, the row of a list', () => {
    const vModel = windowOf(
      "const tried = ref(false);\nconst form = ref({ tax: '' });\nconst taxMissing = computed(() => (tried.value && !form.value.tax ? t('x.noTax') : undefined));",
      '<Combo v-model="form.tax" name="tax" :error-text="taxMissing || fieldErrors.tax" />',
    );
    const model = windowOf(
      "const text = defineModel<string>();\nconst left = ref(false);\nconst message = computed(() => (left.value && !text.value ? t('x.empty') : undefined));",
      '<ion-input :model-value="text" :error-text="message" @ion-blur="left = true" />',
    );
    const row = windowOf(
      'const missing = ref(false);\nconst estimated = (item) => item.kilos === null;\nfunction save() {\n  missing.value = true;\n}',
      `<DecimalInput v-for="item in items" :key="item.id" :error-text="missing && estimated(item) ? $t('x.kilos') : undefined" @update:model-value="kilos(item, $event)" />`,
    );
    const written = windowOf(
      "const tried = ref(false);\nconst form = ref({ percent: '' });\nconst percentError = computed(() => (tried.value && !form.value.percent ? t('x.percent') : undefined));",
      '<ion-input :value="form.percent" :error-text="percentError" @ion-input="form = { ...form, percent: $event.detail.value }" />',
    );
    expect(count(vModel, written, model, row)).toEqual([0, 0, 0, 0]);
  });

  it('lets through what FormModal’s slot, useFormRefusal and a command hand, a translator and what a composable hands that is no ref', () => {
    const source = windowOf(
      "import { useAmountSave } from '../composables/useAmountSave';\nconst { pending } = useAmountSave();\nconst { fieldErrors: told } = useFormRefusal(form, command.error);\nconst { t } = useBaseI18n();",
      `<ion-input name="a" :error-text="fieldErrors.a" />\n<ion-input name="b" :error-text="told.b" />\n<ion-input name="c" :error-text="pending ? t('x.wait') : undefined" />`,
    );
    expect(scanOf(source)).toEqual([]);
  });
});

describe('heldReasons: a sheet that keeps its reasons in a composable of its own and paints them under its blocks (hub#3322)', () => {
  const PAGE = 'apps/x/frontend/pages/SheetPage.vue';
  /** The quote sheet's shape: «Save» keeps what is missing in a ref and hands it back inside the page's `actions`. */
  const KEPT = "export function useActions() {\n  const problems = shallowRef({});\n  const busy = shallowRef(false);\n  return { problems, busy };\n}\n";
  /** The same reasons through `useRefusal`, which takes each away once its field changes. */
  const TOLD =
    "import { useRefusal } from '@erplora/ui/components';\n\nexport function useActions() {\n  const refused = shallowRef({});\n  const busy = shallowRef(false);\n  const said = useRefusal(() => ({ message: 'x', fields: refused.value }));\n  return { problems: said.fieldErrors, busy };\n}\n";
  const SHEET = "import { useActions } from './useActions';\n\nexport function useSheet() {\n  const actions = useActions();\n  return { actions };\n}\n";
  /** A block of the sheet that paints one prop under its field and takes another that it paints nowhere. */
  const PARTIES =
    "<script setup lang=\"ts\">\ndefineProps<{ customerError?: string; showError?: boolean }>();\n</script>\n\n<template>\n<ion-input name=\"customer_name\" :error-text=\"customerError\" />\n<p v-if=\"showError\">x</p>\n</template>\n";
  const pageOf = (fields: string): string =>
    `<script setup lang="ts">\nimport SheetParties from '../components/SheetParties.vue';\nimport { useSheet } from '../composables/useSheet';\nconst { actions } = useSheet();\n</script>\n\n<template>\n<form>\n${fields}\n</form>\n</template>\n`;
  const scan = (actions: string, fields: string): string[] =>
    heldReasons(PAGE, (path) =>
      ({
        [PAGE]: pageOf(fields),
        'apps/x/frontend/composables/useSheet.ts': SHEET,
        'apps/x/frontend/composables/useActions.ts': actions,
        'apps/x/frontend/components/SheetParties.vue': PARTIES,
      })[path],
    );

  it('sees the reasons a nested composable keeps, read by their path in a block’s errors and in a field’s own prop', () => {
    const body = scan(KEPT, '<SheetBody v-model:lines="lines" :errors="actions.problems.value" />');
    const parties = scan(KEPT, '<SheetParties v-model:customer-name="name" :customer-error="actions.problems.value.customer_name" />');
    expect([body, parties]).toEqual([
      [
        `${PAGE}:9: <SheetBody> paints actions.problems.value from actions.problems, which keeps its reason until the next try: hand the reason to FormModal or useFormRefusal with judged({ <field>: … }), which takes it away once the field is corrected`,
      ],
      [
        `${PAGE}:9: <SheetParties> paints actions.problems.value.customer_name from actions.problems, which keeps its reason until the next try: hand the reason to FormModal or useFormRefusal with judged({ <field>: … }), which takes it away once the field is corrected`,
      ],
    ]);
  });

  it('lets through the same reasons handed through useRefusal, and a prop of a block that no field paints', () => {
    const told = scan(TOLD, '<SheetBody v-model:lines="lines" :errors="actions.problems.value" />');
    const unpainted = scan(KEPT, '<SheetParties v-model:customer-name="name" :show-error="actions.busy.value" />');
    expect([told, unpainted]).toEqual([[], []]);
  });
});
