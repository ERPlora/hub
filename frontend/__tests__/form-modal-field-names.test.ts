// @vitest-environment node
// The reader of the guardrail over the names of a FormModal window's fields, tried on windows written for the test:
// what it sees and what it lets through. The check over the hub's own windows is frontend/form-modal-field-names.test.ts.
import { describe, expect, it } from 'vitest';

import { offTheList, paintedApart, read, scan, SOURCES, windows } from './form-modal-field-names';

// ── Positive and negative controls ──────────────────────────────────────────────────────────────────────────────────

/** A window in a test: `fields` inside FormModal's default slot. */
const windowWith = (fields: string, script = '', slot = '#default="{ fieldErrors }"'): string =>
  `<script setup lang="ts">\n${script}\n</script>\n<template>\n  <FormModal v-model:open="open" title="T">\n    <template ${slot}>\n${fields}\n    </template>\n  </FormModal>\n</template>\n`;

const scanOf = (files: Record<string, string>, path = 'apps/x/frontend/components/XFormModal.vue'): string[] =>
  scan(path, (file) => files[file]);

describe('guardrail: every field of a FormModal window that paints its refusal carries its name (hub#888)', () => {
  it('sees a field that paints fieldErrors.<k> without name="<k>", or with another name', () => {
    const fields = [
      '<ion-input data-testid="year" :error-text="fieldErrors.year" />',
      '<ion-input name="nextNumber" :error-text="fieldErrors.next_number" />',
      '<ion-select :errorText="fieldErrors?.invoice_type" />',
      '<ion-textarea v-bind:error-text="fieldErrors.notes" :name="`notes${n}`" />',
    ].join('\n');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(fields) })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:7: <ion-input> paints fieldErrors.year without name="year"',
      'apps/x/frontend/components/XFormModal.vue:8: <ion-input> paints fieldErrors.next_number without name="next_number"',
      'apps/x/frontend/components/XFormModal.vue:9: <ion-select> paints fieldErrors?.invoice_type without name="invoice_type"',
      'apps/x/frontend/components/XFormModal.vue:10: <ion-textarea> paints fieldErrors.notes without name="notes"',
    ]);
  });

  it('lets through name="<k>", a literal :name, :name="<expr>" for fieldErrors[<expr>] and any name for another way', () => {
    const fields = [
      '<ion-input name="year" :error-text="fieldErrors.year" />',
      '<ion-input :name="\'next_number\'" :error-text="fieldErrors.next_number" />',
      '<ion-input v-for="field in FIELDS" :key="field" :name="field" :error-text="fieldErrors[field]" />',
      '<ion-input v-for="(line, i) in lines" :key="i" :name="`lines.${i}.price`" :error-text="errorOf(fieldErrors, i, \'price\')" />',
      '<ion-input :error-text="message" />',
      '<ion-toggle :checked="on" />',
    ].join('\n');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(fields) })).toEqual([]);
  });

  it('sees fieldErrors[<expr>] without its :name and another way of painting it without any name', () => {
    const fields = [
      '<ion-input v-for="field in FIELDS" :key="field" :name="other" :error-text="fieldErrors[field]" />',
      '<ion-input v-for="(line, i) in lines" :key="i" :error-text="errorOf(fieldErrors, i, \'price\')" />',
      '<Combo :error-text="fieldErrors[a] || fieldErrors[`${a}_id`]" />',
    ].join('\n');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(fields) })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:7: <ion-input> paints fieldErrors[field] without :name="field"',
      "apps/x/frontend/components/XFormModal.vue:8: <ion-input> paints errorOf(fieldErrors, i, 'price') without a name",
      'apps/x/frontend/components/XFormModal.vue:9: <Combo> paints fieldErrors[a] || fieldErrors[`${a}_id`] without a name',
    ]);
  });

  it('sees a refusal the window paints apart, under a field or a group, with no control named after it (hub#1448)', () => {
    const fields = [
      '<ion-toggle :checked="on" @ion-change="on = $event.detail.checked" />',
      '<p v-if="fieldErrors.is_default" data-testid="x-is_default-error">{{ fieldErrors.is_default }}</p>',
      '<div name="customer">',
      '  <small v-if="fieldErrors.customer">{{ fieldErrors.customer }}</small>',
      '</div>',
      '<InlineFeedback v-if="fieldErrors?.days" tone="danger">{{ fieldErrors?.days }}</InlineFeedback>',
      '<span>{{ fieldErrors.buttons }}</span>',
    ].join('\n');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(fields) })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:8: <p> paints fieldErrors.is_default apart and no control carries name="is_default"',
      'apps/x/frontend/components/XFormModal.vue:10: <small> paints fieldErrors.customer apart and no control carries name="customer"',
      'apps/x/frontend/components/XFormModal.vue:12: <InlineFeedback> paints fieldErrors?.days apart and no control carries name="days"',
      'apps/x/frontend/components/XFormModal.vue:13: <span> paints fieldErrors.buttons apart and no control carries name="buttons"',
    ]);
  });

  it('lets through a refusal painted apart when a field, a group of fields or a component carries its name', () => {
    const fields = [
      '<ion-toggle name="is_default" :checked="on" />',
      '<p v-if="fieldErrors.is_default">{{ fieldErrors.is_default }}</p>',
      '<fieldset ref="tiersGroup" name="tiers">',
      '  <ion-input v-for="(tier, i) in tiers" :key="i" :name="`tiers.${i}.percent`" :error-text="fieldErrors[`tiers.${i}.percent`]" />',
      '  <p v-if="fieldErrors.tiers">{{ fieldErrors.tiers }}</p>',
      '</fieldset>',
      '<ion-checkbox v-for="day in week" :key="day" :name="\'days\'" />',
      '<InlineFeedback v-if="fieldErrors.days">{{ fieldErrors.days }}</InlineFeedback>',
      '<CustomerSearch v-model="customer" name="customer" />',
      '<small v-if="fieldErrors.customer">{{ fieldErrors.customer }}</small>',
    ].join('\n');
    const voiced = "const tiersChanged = useGroupChange('tiersGroup');";
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(fields, voiced) })).toEqual([]);
  });

  it('counts a group’s fieldset only when the window hands its ref to useGroupChange: on its own it says no change', () => {
    const group = (attributes: string): string =>
      [`<fieldset${attributes} name="tiers">`, '  <p v-if="fieldErrors.tiers">{{ fieldErrors.tiers }}</p>', '</fieldset>'].join('\n');
    const voiced = "const tiersChanged = useGroupChange('tiersGroup');";
    const mute = [
      'apps/x/frontend/components/XFormModal.vue:8: <p> paints fieldErrors.tiers apart and its <fieldset name="tiers"> says no change: hand its ref to useGroupChange',
    ];
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group('')) })).toEqual(mute);
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group(' ref="tiersGroup"')) })).toEqual(mute);
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group(' ref="weekGroup"'), voiced) })).toEqual(mute);
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group(' ref="tiersGroup"'), voiced) })).toEqual([]);
  });

  it('counts a FieldGroup as the fieldset it paints: named after a refusal, only once its ref goes to useGroupChange', () => {
    const group = (attributes: string): string =>
      [`<FieldGroup${attributes} name="tiers">`, '  <p v-if="fieldErrors.tiers">{{ fieldErrors.tiers }}</p>', '</FieldGroup>'].join('\n');
    const voiced = "const tiersChanged = useGroupChange('tiersGroup');";
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group(' ref="tiersGroup"')) })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:8: <p> paints fieldErrors.tiers apart and its <FieldGroup name="tiers"> says no change: hand its ref to useGroupChange',
    ]);
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': windowWith(group(' ref="tiersGroup"'), voiced) })).toEqual([]);
  });

  it('sees a window that takes fieldErrors yet reads the refusal it hands FormModal raw in its script (hub#1460)', () => {
    const script = [
      'const error = computed(() => (schedule ? update.error.value : creation.error.value));',
      'const errorsByDay = computed(() => dayErrors(error.value?.fields ?? {}, sent.value));',
      "const nameError = computed(() => creation.error.value?.fields?.name ?? '');",
      'const fields = computed(() => action.value?.fields ?? []);',
    ].join('\n');
    const fields = '<p v-if="errorsByDay[day]">{{ errorsByDay[day] }}</p>';
    const source = windowWith(fields, script).replace('<FormModal ', '<FormModal :error="error" ');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': source })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:3: reads error.value?.fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
      'apps/x/frontend/components/XFormModal.vue:4: reads creation.error.value?.fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
    ]);
  });

  it('lets through a window that hands FormModal its refusal reshaped and paints fieldErrors of its slot, and another object’s refusal', () => {
    const script = ['const refusal = computed(() => refusalByDay(error.value));', 'const steps = computed(() => wizard.refusal.fields);'].join('\n');
    const fields = '<p v-if="fieldErrors[`days.${i}`]">{{ fieldErrors[`days.${i}`] }}</p>';
    const source = windowWith(fields, script).replace('<FormModal ', '<FormModal :error="refusal" ');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': source })).toEqual([]);
  });

  it('sees a window that does not take fieldErrors and paints its fields from the refusal read raw (hub#1470)', () => {
    const script = [
      "const nameError = computed(() => (missing.value ? t('required') : (error.value?.fields?.name ?? null)));",
      'const fieldError = (field: string) => command.error.value?.fields?.[field] ?? null;',
    ].join('\n');
    const bare = `<script setup lang="ts">\n${script}\n</script>\n<template>\n  <FormModal :error="error" title="T">\n    <ion-input :error-text="nameError" />\n  </FormModal>\n</template>\n`;
    expect(scanOf({ 'apps/x/frontend/components/XModal.vue': bare }, 'apps/x/frontend/components/XModal.vue')).toEqual([
      'apps/x/frontend/components/XModal.vue:2: reads error.value?.fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
      'apps/x/frontend/components/XModal.vue:3: reads command.error.value?.fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
    ]);
  });

  it('sees a window that hands the refusal it gives FormModal to a function reading its fields (hub#3322)', () => {
    const script = [
      "import { errorFields } from '../lib/errors';",
      "import { fieldErrors as fieldsOf } from '@erplora/ui/sdk';",
      'const fields = computed(() => errorFields(error.value));',
      'const more = computed(() => fieldsOf(error));',
    ].join('\n');
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith('<ion-input :error-text="fields.name" />', script).replace('<FormModal ', '<FormModal :error="error" '),
      'apps/x/frontend/lib/errors.ts': 'export function errorFields(error: unknown) {\n  return error instanceof ApiError ? { ...error.fields } : {};\n}\n',
    };
    expect(scanOf(files)).toEqual([
      'apps/x/frontend/components/XFormModal.vue:4: hands error.value to errorFields, which reads its fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
      'apps/x/frontend/components/XFormModal.vue:5: hands error to fieldsOf, which reads its fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
    ]);
  });

  it('lets through a function that reads no fields of the refusal, and one that reshapes another object’s refusal', () => {
    const script = [
      "import { isGone, refusal } from '../lib/errors';",
      'const error = computed(() => refusal(command.error.value));',
      'const gone = computed(() => isGone(error.value) || String(error.value));',
    ].join('\n');
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith('<ion-input name="name" :error-text="fieldErrors.name" />', script).replace('<FormModal ', '<FormModal :error="error" '),
      'apps/x/frontend/lib/errors.ts': [
        "export const isGone = (error: unknown) => error instanceof ApiError && error.code === 'gone';",
        'export function refusal(error: unknown) {',
        '  return error instanceof ApiError ? { message: error.message, fields: error.fields } : null;',
        '}',
      ].join('\n'),
    };
    expect(scanOf(files)).toEqual([]);
  });

  /** A window without the slot's fieldErrors: `script`, and `field` inside FormModal, which takes `error`. */
  const bareWindow = (script: string, error: string, field: string): string =>
    `<script setup lang="ts">\n${script}\n</script>\n<template>\n  <FormModal :error="${error}" title="T">\n    ${field}\n  </FormModal>\n</template>\n`;
  const RAW = 'which reads its fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal';

  it('follows a derived refusal to its origin: a window that hands FormModal `failure` and paints its fields from the error it came from (hub#3322)', () => {
    const script = [
      "import { refusalFields, refusalOutsideFields } from '../lib/apiErrors';",
      'const error = computed(() => create.error.value ?? update.error.value);',
      'const errors = computed(() => refusalFields(error.value));',
      'const failure = computed(() => {',
      "  const message = refusalOutsideFields(error.value, ['name']);",
      '  return message ? { message } : null;',
      '});',
    ].join('\n');
    const files = {
      'apps/x/frontend/components/XModal.vue': bareWindow(script, 'failure', '<ion-input name="name" :error-text="errors.name" />'),
      'apps/x/frontend/lib/apiErrors.ts': [
        'export function refusalFields(err: unknown): Record<string, string> {',
        '  return err instanceof ApiError && err.fields ? { ...err.fields } : {};',
        '}',
        'export function refusalOutsideFields(err: unknown, shown: readonly string[]): string {',
        '  return Object.keys(refusalFields(err)).every((field) => shown.includes(field)) ? \'\' : String(err);',
        '}',
      ].join('\n'),
    };
    expect(scanOf(files, 'apps/x/frontend/components/XModal.vue')).toEqual([`apps/x/frontend/components/XModal.vue:4: hands error.value to refusalFields, ${RAW}`]);
  });

  it('follows the refusal to the command it comes from: fieldErrors(create.error.value) beside `error = computed(() => create.error.value)` (hub#3322)', () => {
    const script = [
      "import { fieldErrors } from '@erplora/ui/sdk';",
      'const error = computed(() => create.error.value);',
      'const fields = computed(() => fieldErrors(create.error.value));',
    ].join('\n');
    const files = { 'apps/x/frontend/components/XModal.vue': bareWindow(script, 'error', '<ion-input name="name" :error-text="fields.name" />') };
    expect(scanOf(files, 'apps/x/frontend/components/XModal.vue')).toEqual([`apps/x/frontend/components/XModal.vue:4: hands create.error.value to fieldErrors, ${RAW}`]);
  });

  it('treats a function of the window’s own script like an imported one: declared or as an arrow (hub#3322)', () => {
    const script = [
      'const error = computed(() => create.error.value);',
      'function fieldsOf(refused: unknown): Record<string, string> {',
      '  return refused instanceof ApiError ? { ...refused.fields } : {};',
      '}',
      'const pick = (refused: unknown) => (refused as ApiError).fields ?? {};',
      'const shown = computed(() => fieldsOf(error.value));',
      'const more = computed(() => pick(create.error.value));',
    ].join('\n');
    const files = { 'apps/x/frontend/components/XModal.vue': bareWindow(script, 'error', '<ion-input name="name" :error-text="shown.name" />') };
    expect(scanOf(files, 'apps/x/frontend/components/XModal.vue')).toEqual([
      `apps/x/frontend/components/XModal.vue:7: hands error.value to fieldsOf, ${RAW}`,
      `apps/x/frontend/components/XModal.vue:8: hands create.error.value to pick, ${RAW}`,
    ]);
  });

  it('lets through the refusal reshaped on its way to FormModal, by a local or an imported function, and another command’s refusal', () => {
    const script = [
      "import { refusal } from '../lib/refusal';",
      "const error = computed<FormModalError | null>(() => refusal(command.error.value, t('failed')));",
      'function withFields(refused: unknown) {',
      '  return refused instanceof ApiError ? { message: refused.message, fields: refused.fields } : null;',
      '}',
      'const shown = computed(() => withFields(other.error.value));',
      'const failure = computed(() => error.value ?? withFields(update.error.value));',
      'const gone = computed(() => isGone(update.error.value));',
      'function isGone(refused: unknown) {',
      "  return refused instanceof ApiError && refused.code === 'gone';",
      '}',
    ].join('\n');
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith('<ion-input name="name" :error-text="fieldErrors.name" />', script).replace('<FormModal ', '<FormModal :error="failure" '),
      'apps/x/frontend/lib/refusal.ts': 'export function refusal(error: unknown, fallback: string) {\n  return error instanceof ApiError ? { message: error.message, fields: error.fields } : { message: fallback };\n}\n',
    };
    expect(scanOf(files)).toEqual([]);
  });

  it('lets through a raw read that only writes a value the refusal handed to FormModal is derived from: the window takes corrected fields away itself', () => {
    const script = [
      'const refusal = computed(() => update.error.value);',
      'const edited = ref<ReadonlySet<string>>(new Set());',
      'const error = computed(() => (refusal.value?.fields ? { ...refusal.value, fields: shown(refusal.value.fields, edited.value) } : refusal.value));',
      'function set(field: string): void {',
      '  if (refusal.value?.fields?.[field] !== undefined) edited.value = new Set([...edited.value, field]);',
      '}',
      'const stale = computed(() => (refusal.value?.fields?.name ? 1 : 0));',
    ].join('\n');
    const files = { 'apps/x/frontend/components/XFormModal.vue': windowWith('<ion-input name="name" :error-text="fieldErrors.name" />', script).replace('<FormModal ', '<FormModal :error="error" ') };
    expect(scanOf(files)).toEqual([
      'apps/x/frontend/components/XFormModal.vue:8: reads refusal.value?.fields raw: nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal',
    ]);
  });

  it('lets through a window that does not take fieldErrors and reads nothing of its refusal raw', () => {
    const script = "const message = computed(() => (missing.value ? t('required') : undefined));";
    const bare = `<script setup lang="ts">\n${script}\n</script>\n<template>\n  <FormModal :error="error" title="T">\n    <ion-input :error-text="message" />\n  </FormModal>\n</template>\n`;
    expect(scanOf({ 'apps/x/frontend/components/XModal.vue': bare }, 'apps/x/frontend/components/XModal.vue')).toEqual([]);
  });

  it('sees a refusal painted apart in the component the window hands it to, under the prop’s name', () => {
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith('<WeekEditor v-model="week" :errors="fieldErrors" />', "import WeekEditor from './WeekEditor.vue';"),
      'apps/x/frontend/components/WeekEditor.vue': '<template>\n  <div>\n    <p v-if="errors.days">{{ errors.days }}</p>\n  </div>\n</template>\n',
    };
    expect(scanOf(files)).toEqual(['apps/x/frontend/components/WeekEditor.vue:3: <p> paints errors.days apart and no control carries name="days"']);
  });

  it('reads the refusal under the name the slot gives it, and on a FormModal that takes the slot itself', () => {
    const renamed = windowWith('<ion-input :error-text="errors.code" />', '', '#default="{ fieldErrors: errors }"');
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': renamed })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:7: <ion-input> paints errors.code without name="code"',
    ]);
    const own = '<template>\n  <FormModal v-slot="{ fieldErrors }" title="T">\n    <ion-input :error-text="fieldErrors.code" />\n  </FormModal>\n</template>\n';
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': own })).toEqual([
      'apps/x/frontend/components/XFormModal.vue:3: <ion-input> paints fieldErrors.code without name="code"',
    ]);
  });

  it('leaves alone a page that is no FormModal window, and a window that does not take fieldErrors', () => {
    const page = '<template>\n  <ion-input :error-text="fieldErrors.code" />\n</template>\n';
    expect(scanOf({ 'apps/x/frontend/pages/XPage.vue': page }, 'apps/x/frontend/pages/XPage.vue')).toEqual([]);
    const bare = '<template>\n  <FormModal title="T">\n    <ion-input :error-text="error" />\n  </FormModal>\n</template>\n';
    expect(scanOf({ 'apps/x/frontend/components/XFormModal.vue': bare })).toEqual([]);
  });

  it('follows the refusal into the component the window hands it to, in its own file, once', () => {
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith(
        '<LinesEditor v-model="lines" :field-errors="fieldErrors" />\n<lines-editor v-model="more" :field-errors="fieldErrors" />',
        "import LinesEditor from './LinesEditor.vue';",
      ),
      'apps/x/frontend/components/LinesEditor.vue':
        '<template>\n  <div>\n    <ion-input :error-text="fieldErrors.description" />\n    <ion-input name="price" :error-text="fieldErrors.price" />\n  </div>\n</template>\n',
    };
    expect(scanOf(files)).toEqual(['apps/x/frontend/components/LinesEditor.vue:3: <ion-input> paints fieldErrors.description without name="description"']);
  });

  it('follows the refusal into a component of the library, in its own file there', () => {
    const library = 'packages/ui/src/components/OperationForm/OperationFields.vue';
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith(
        '<OperationFields v-model="form" :field-errors="fieldErrors" />',
        "import { FormModal, OperationFields } from '@erplora/ui/components';",
      ),
      [library]: '<template>\n  <div>\n    <ion-input :error-text="fieldErrors.description" />\n  </div>\n</template>\n',
    };
    expect(scanOf(files)).toEqual([`${library}:3: <ion-input> paints fieldErrors.description without name="description"`]);
  });

  it('says so when the window hands its refusal to a component this guard cannot read', () => {
    const files = {
      'apps/x/frontend/components/XFormModal.vue': windowWith('<Lines :field-errors="fieldErrors" />', "import { Lines } from '@erplora/ui/components';"),
    };
    expect(scanOf(files)).toEqual(["apps/x/frontend/components/XFormModal.vue:7: <Lines> takes the window's refusal and this guard cannot read it"]);
  });

  it('tells the files over their number (new unnamed fields) and the stale numbers (fields named, list not lowered)', () => {
    const list = { 'a.vue': 2, 'b.vue': 1 };
    expect(offTheList({ 'a.vue': 2, 'b.vue': 1 }, list)).toEqual({ over: [], stale: [] });
    expect(offTheList({ 'a.vue': 3, 'c.vue': 1 }, list)).toEqual({
      over: ['a.vue', 'c.vue'],
      stale: ['a.vue: 3 unnamed, the list says 2', 'b.vue: 0 unnamed, the list says 1'],
    });
    expect(offTheList({ 'a.vue': 1, 'b.vue': 1 }, list)).toEqual({ over: [], stale: ['a.vue: 1 unnamed, the list says 2'] });
  });

  it('reads the real windows: it finds the windows of the hub and the fields they paint the refusal on', () => {
    const reaches = [...SOURCES.entries()].flatMap(([file, source]) => windows(read(source)?.nodes ?? []).map(() => file));
    expect(reaches.length).toBeGreaterThan(40);
    expect(reaches).toContain('apps/invoice/frontend/components/SeriesFormModal.vue');
  });

  it('reads the real windows: it finds the refusals they paint apart', () => {
    const apart = [...SOURCES.entries()].flatMap(([file, source]) =>
      windows(read(source)?.nodes ?? []).flatMap((reach) => paintedApart(reach).map((notice) => `${file}#${notice.key}`)),
    );
    expect(apart).toEqual(
      expect.arrayContaining([
        'apps/appointment/frontend/components/AppointmentFormModal.vue#customer',
        'apps/modifier/frontend/components/OptionFormModal.vue#is_default',
        'apps/pricing/frontend/components/RuleFormModal.vue#tiers',
        'apps/staff/frontend/components/ScheduleFormModal.vue#days',
        'apps/whatsapp_inbox/frontend/components/TemplateFormModal.vue#buttons',
      ]),
    );
  });
});
