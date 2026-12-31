// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { unseenAnswers } from './unseen-answers';

const FILE = 'apps/x/frontend/pages/NotePage.vue';
const page = (script: string, template: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;
const scanOf = (script: string, template: string, others: Record<string, string> = {}): string[] => {
  const source = page(script, template);
  return unseenAnswers(FILE, (path) => (path === FILE ? source : others[path]));
};

const COMMAND = "const save = useCommand('x.note.save');";
const SAID = 'const { showsError, fieldErrors } = useRefusal(save.error);';
const IN_VIEW = 'const { showsError, fieldErrors } = useRefusal(save.error, { inView: form });';
const BY_THE_FORM = 'const { showsError, fieldErrors } = useFormRefusal(form, save.error);';
const notice = (more: string, when = 'save.error.value'): string => `<InlineFeedback v-if="${when}" tone="danger"${more}>{{ save.error.value.message }}</InlineFeedback>`;

describe('unseenAnswers: a refusal painted where the person who pressed may not be looking', () => {
  it('sees the red notice of a command that does not come into view', () => {
    expect(scanOf(COMMAND, notice(''))).toEqual([`${FILE}#save.error`]);
    expect(scanOf(COMMAND, notice(' answers'))).toEqual([]);
  });

  it('sees one painted while showsError says so, unless the refusal knows where its form is', () => {
    const guarded = notice('', 'showsError');
    expect(scanOf(`${COMMAND}\n${SAID}`, guarded)).toEqual([`${FILE}#save.error`, `${FILE}#useRefusal`]);
    expect(scanOf(`${COMMAND}\n${IN_VIEW}`, guarded)).toEqual([]);
    expect(scanOf(`${COMMAND}\n${BY_THE_FORM}`, guarded)).toEqual([]);
  });

  it('sees the marks of the fields of a form whose refusal does not know where it is', () => {
    expect(scanOf(`${COMMAND}\n${SAID}`, '<ion-input :error-text="fieldErrors.name" />')).toEqual([`${FILE}#useRefusal`]);
    expect(scanOf(`${COMMAND}\nconst { showsError } = useRefusal(save.error);`, notice(' answers', 'showsError'))).toEqual([]);
  });

  it('sees a press stopped by a missing field that nothing brings into view', () => {
    const missing = 'const toSave = useMissingFields(() => missingOf({ name: name.value }), save.error);\nfunction press() {\n  if (toSave.stops()) return;\n}';
    expect(scanOf(missing, '<ion-input />')).toEqual([`${FILE}#useMissingFields`]);
    expect(scanOf(missing.replace('return;', 'return bringMarkIntoView(form.value);'), '<ion-input />')).toEqual([]);
    expect(scanOf(`${missing.replace('return;', 'return sayItAllAgain();')}\nconst { sayItAllAgain } = useFormRefusal(form, toSave.refusal);`, '<ion-input />')).toEqual([]);
  });

  it('sees one notice that says how each press went, red when it was refused', () => {
    const outcome = "const result = shallowRef<{ tone: 'success' | 'danger'; text: string } | null>(null);\nasync function press() {\n  result.value = { tone: 'danger', text: 'No' };\n}";
    const said = (more: string): string => `<InlineFeedback v-if="result" :tone="result.tone"${more}>{{ result.text }}</InlineFeedback>`;
    expect(scanOf(outcome, said(''))).toEqual([`${FILE}#result`]);
    expect(scanOf(outcome, said(' answers'))).toEqual([]);
    expect(scanOf(outcome, `<FormModal>${said('')}</FormModal>`)).toEqual([]);
    const read = "const result = computed(() => (broken.value ? { tone: 'danger' as const, text: 'No' } : null));";
    expect(scanOf(read, said(''))).toEqual([]);
    const handed = "const result = shallowRef<Result>(null);\nasync function act(said = result) {\n  said.value = { tone: 'danger', text: 'No' };\n}";
    expect(scanOf(handed, said(''))).toEqual([`${FILE}#result`]);
  });

  it('sees a warning kept from what a command answered (a paper that did not print)', () => {
    const kept = `${COMMAND}\nconst unprinted = ref(false);\nasync function press() {\n  unprinted.value = !!(await save.run({})).print_error;\n}`;
    const warning = (more: string): string => `<InlineFeedback v-if="unprinted" tone="warning"${more}>It did not print.</InlineFeedback>`;
    expect(scanOf(kept, warning(''))).toEqual([`${FILE}#unprinted`]);
    expect(scanOf(kept, warning(' answers'))).toEqual([]);
    expect(scanOf(kept, `<FormModal>${warning('')}</FormModal>`)).toEqual([]);
    expect(scanOf(kept.replace(COMMAND, ''), warning(''))).toEqual([]);
    expect(scanOf(`${COMMAND}\nconst unprinted = computed(() => rows.value.length > 9);`, warning(''))).toEqual([]);
  });

  it('leaves alone the windows, whose form does it, and what says something else', () => {
    expect(scanOf(COMMAND, `<FormModal>${notice('')}</FormModal>`)).toEqual([]);
    expect(scanOf("const { error } = useLive('x.note.list', {});", '<InlineFeedback v-if="error" tone="danger">{{ error.message }}</InlineFeedback>')).toEqual([]);
    expect(scanOf(COMMAND, '<InlineFeedback v-if="save.error.value" tone="info">{{ save.error.value.message }}</InlineFeedback>')).toEqual([]);
  });
});

describe('unseenAnswers: whatever a press changes, wherever the page paints it', () => {
  const PRINT = "const sent = ref<string | null>(null);\nasync function print() {\n  sent.value = await queue();\n}";
  const sheet = (more: string, main = ''): string =>
    `<FormModal${main}><InlineFeedback v-if="sent"${more}>{{ sent }}</InlineFeedback><template #footer><ion-button @click="print">Print</ion-button></template></FormModal>`;

  it('sees a notice of a window that answers one of its other buttons: the window only brings its main one into view', () => {
    expect(scanOf(PRINT, sheet(''))).toEqual([`${FILE}#sent`]);
    expect(scanOf(PRINT, sheet(' answers'))).toEqual([]);
  });

  it('leaves alone a notice whose button is on it or beside it: its answer is where the press was', () => {
    const retry = "const { error, refetch } = useLive('x.note.list', {});\nconst retrying = ref(false);\nasync function retry() {\n  retrying.value = true;\n  await refetch();\n  retrying.value = false;\n}";
    const onIt = '<InlineFeedback v-if="error" tone="danger">{{ retrying ? "…" : error.message }}<template #actions><ion-button @click="retry">Retry</ion-button></template></InlineFeedback>';
    expect(scanOf(retry, onIt)).toEqual([]);
    expect(scanOf(PRINT, '<div><ion-button @click="print">Print</ion-button><InlineFeedback v-if="sent">{{ sent }}</InlineFeedback></div>')).toEqual([]);
    expect(scanOf(PRINT, '<header><ion-button @click="print">Print</ion-button></header><InlineFeedback v-if="sent">{{ sent }}</InlineFeedback>')).toEqual([`${FILE}#sent`]);
  });

  it('leaves alone a default of a parameter, which writes nothing', () => {
    const said = "const run = ref('');\nfunction say(text: string, run = '') {\n  shown.value = text;\n}";
    expect(scanOf(said, '<InlineFeedback v-if="run">{{ run }}</InlineFeedback><header><ion-button @click="say(\'x\')">Say</ion-button></header>')).toEqual([]);
  });

  it('leaves alone a notice the component brings into view itself', () => {
    const brought = `${PRINT.replace('sent.value = await queue();', 'sent.value = await queue();\n  await nextTick();\n  sentNotice.value?.$el.scrollIntoView({ block: "nearest" });')}`;
    expect(scanOf(brought, '<InlineFeedback v-if="sent" ref="sentNotice">{{ sent }}</InlineFeedback><ion-button @click="print">Print</ion-button>')).toEqual([]);
  });

  it('sees a notice worked out from what a press kept, whatever its tone', () => {
    const worked = `${PRINT}\nconst said = computed(() => (sent.value ? { tone: 'warning' as const, text: sent.value } : null));`;
    const notice = (more: string): string => `<InlineFeedback v-if="said" :tone="said.tone"${more}>{{ said.text }}</InlineFeedback><ion-button @click="print">Print</ion-button>`;
    expect(scanOf(worked, notice(''))).toEqual([`${FILE}#sent`]);
    expect(scanOf(worked, notice(' answers'))).toEqual([]);
  });

  it('sees the error of a command a button runs, in a window too', () => {
    const run = "const mark = useCommand('x.note.mark');";
    const template = (more: string): string =>
      `<FormModal><InlineFeedback v-if="mark.error.value" tone="danger"${more}>{{ mark.error.value.message }}</InlineFeedback><template #footer><ion-button @click="mark.run({})">Mark</ion-button></template></FormModal>`;
    expect(scanOf(run, template(''))).toEqual([`${FILE}#mark.error`]);
    expect(scanOf(run, template(' answers'))).toEqual([]);
  });

  it('leaves alone a type written before a value, and a refusal that knows where its form is', () => {
    const typed = "async function print() {\n  const names: string[] = [];\n  await queue(names);\n}";
    expect(scanOf(typed, '<InlineFeedback v-if="string">{{ string }}</InlineFeedback><ion-button @click="print">Print</ion-button>')).toEqual([]);
    const known = `${COMMAND}\n${BY_THE_FORM}\nfunction press() {\n  void save.run({});\n}`;
    expect(scanOf(known, `${notice('', 'showsError')}<ion-button @click="press">Save</ion-button>`)).toEqual([]);
  });

  it('leaves alone what no press writes: something the page read by itself', () => {
    const read = "const { error } = useLive('x.note.list', {});\nfunction open() {\n  shown.value = true;\n}";
    expect(scanOf(read, '<InlineFeedback v-if="error" tone="danger">{{ error.message }}</InlineFeedback><ion-button @click="open">Open</ion-button>')).toEqual([]);
  });

  it('leaves alone a notice of what the person types, though a button writes it too: it would jump at each key', () => {
    const form = "const form = ref({ name: '', lines: [] });\nfunction addLine() {\n  form.value = { ...form.value, lines: [...form.value.lines, {}] };\n}";
    const warning = '<InlineFeedback v-if="form.lines.length > 9" tone="warning">Many</InlineFeedback><ion-button @click="addLine">Add</ion-button>';
    expect(scanOf(form, `<ion-input v-model="form.name" />${warning}`)).toEqual([]);
    expect(scanOf(form, `<ion-input :value="form.name" @ion-input="form = { ...form, name: $event.detail.value }" />${warning}`)).toEqual([]);
    expect(scanOf(form, warning)).toEqual([`${FILE}#form`]);
    const watched = `${form}\nconst many = ref(false);\nwatch(form, () => {\n  many.value = form.value.lines.length > 9;\n});`;
    expect(scanOf(watched, warning.replace('form.lines.length > 9', 'many'))).toEqual([]);
  });

  it('leaves alone a press that only empties what a notice says: it takes the notice away', () => {
    const cleared = "const failure = ref<string | null>(null);\nfunction save() {\n  failure.value = null;\n}";
    expect(scanOf(cleared, '<InlineFeedback v-if="failure">{{ failure }}</InlineFeedback><header><ion-button @click="save">Save</ion-button></header>')).toEqual([]);
  });

  it('still sees a notice a watch only clears, when what it is about changes', () => {
    const cleared = `${"const sent = ref<string | null>(null);\nasync function print() {\n  sent.value = await queue();\n}"}\nwatch(() => props.id, () => {\n  sent.value = null;\n});`;
    expect(scanOf(cleared, '<InlineFeedback v-if="sent">{{ sent }}</InlineFeedback><ion-button @click="print">Print</ion-button>')).toEqual([`${FILE}#sent`]);
  });

  const EDIT = 'const editing = ref<Course | null>(null);';
  const FORM = 'apps/x/frontend/components/CourseForm.vue';
  const formOf = (script: string): Record<string, string> => ({ [FORM]: page(script, '<ion-input ref="nameField" />') });
  const builder = "<ion-list><CourseCard v-for=\"course in courses\" :key=\"course.id\" @edit=\"editing = course\" /></ion-list><CourseForm :course=\"editing\" />";
  const IMPORTS = "import CourseCard from '../components/CourseCard.vue';\nimport CourseForm from '../components/CourseForm.vue';";

  it('sees a form a press fills away from the button, which nothing brings into view', () => {
    expect(scanOf(`${IMPORTS}\n${EDIT}`, builder, formOf('const props = defineProps<{ course: Course | null }>();'))).toEqual([`${FILE}#CourseForm`]);
    expect(scanOf(`${IMPORTS}\n${EDIT}`, `<section><h2>Courses</h2>${builder}</section>`, formOf(''))).toEqual([`${FILE}#CourseForm`]);
    const guarded = builder.replace('<ion-list>', '<ion-list v-if="courses.length">').replace('<CourseForm ', '<CourseForm v-if="ready" ');
    expect(scanOf(`${IMPORTS}\n${EDIT}`, `<section><p v-if="!courses.length">None</p>${guarded}</section>`, formOf(''))).toEqual([`${FILE}#CourseForm`]);
  });

  it('leaves alone a form that comes into view by itself, or that the press brings', () => {
    const focused = "const props = defineProps<{ course: Course | null }>();\nwatch(() => props.course, () => nameField.value?.$el.setFocus());";
    expect(scanOf(`${IMPORTS}\n${EDIT}`, builder, formOf(focused))).toEqual([]);
    const brought = `${IMPORTS}\n${EDIT}\nfunction edit(course: Course) {\n  editing.value = course;\n  void bringIntoView(formEl.value);\n}`;
    expect(scanOf(brought, builder.replace('editing = course', 'edit(course)'), formOf(''))).toEqual([]);
  });

  it('leaves alone a form that opens beside its button, or in a window', () => {
    const adding = 'const adding = ref(false);';
    expect(scanOf(adding, '<div><ion-button @click="adding = true">Add</ion-button><div v-if="adding"><ion-textarea /></div></div>')).toEqual([]);
    expect(scanOf(adding, '<div><ion-button @click="adding = true">Add</ion-button></div><section><FormModal v-model:open="adding"><ion-input /></FormModal></section>')).toEqual([]);
    const row = '<ion-list><ion-item v-for="device in devices" :key="device.id"><div class="row"><ion-button @click="naming = device.id">Rename</ion-button></div><form v-if="naming === device.id"><ion-input /></form></ion-item></ion-list>';
    expect(scanOf('const naming = ref<string | null>(null);', row)).toEqual([]);
    const swapped = '<section><form v-if="adding"><ion-input /></form><div v-else><p>…</p><ion-button @click="adding = true">Edit</ion-button></div></section>';
    expect(scanOf(adding, swapped)).toEqual([]);
    const editable = "import ExpenseForm from '../components/ExpenseForm.vue';\nconst editing = ref(false);";
    expect(scanOf(editable, '<ExpenseForm :readonly="!editing" /><footer><ion-button @click="editing = true">Edit</ion-button></footer>', { 'apps/x/frontend/components/ExpenseForm.vue': page('', '<ion-input />') })).toEqual([]);
    const far = '<header><ion-button @click="adding = true">Add</ion-button></header><article><p>…</p><form v-if="adding"><ion-input /></form></article>';
    expect(scanOf(adding, far)).toEqual([`${FILE}#form`]);
  });
});

describe('unseenAnswers: a notice the main button of a window writes, or a notice of a component of its own', () => {
  const SAVE = "const unsaved = ref<string | null>(null);\nasync function save() {\n  unsaved.value = await upload();\n}";

  it('sees a notice the main button of a window writes: the window brings into view only its own refusal', () => {
    const window = (more: string): string =>
      `<FormModal @submit="save"><InlineFeedback v-if="unsaved" tone="warning"${more}>{{ unsaved }}</InlineFeedback><ion-input /></FormModal>`;
    expect(scanOf(SAVE, window(''))).toEqual([`${FILE}#unsaved`]);
    expect(scanOf(SAVE, window(' answers'))).toEqual([]);
  });

  const NOTICE = 'apps/x/frontend/components/PhotoNotice.vue';
  const noticeOf = (more: string, said = 'failure'): Record<string, string> => ({
    [NOTICE]: page(
      'const props = withDefaults(defineProps<{ failure: { reason: string } | null; disabled?: boolean }>(), { disabled: false });',
      `<InlineFeedback v-if="${said}" tone="warning"${more}>{{ ${said}.reason }}<template #actions><ion-button @click="emit('retry')">Retry</ion-button></template></InlineFeedback>`,
    ),
  });
  const HANDLE =
    "import PhotoNotice from '../components/PhotoNotice.vue';\nimport { usePhotoSave } from '../lib/photo';\nconst photo = usePhotoSave<Item>(steps, image);\nasync function save() {\n  await photo.save(item);\n}";
  const SAVES = {
    'apps/x/frontend/lib/photo.ts':
      'export function usePhotoSave<R>(steps: Steps, draft: Ref<Draft>) {\n  const failure = shallowRef<{ reason: string } | null>(null);\n  async function save(saved: R) {\n    failure.value = await steps.upload(saved, draft.value);\n  }\n  return { save, failure };\n}',
  };
  const withNotice = (more: string, said?: string): Record<string, string> => ({ ...SAVES, ...noticeOf(more, said) });

  it('sees a notice of a component of its own, painted from what a press away from it changes', () => {
    const header = '<header><ion-button @click="save">Save</ion-button></header><PhotoNotice :failure="photo.failure.value" />';
    expect(scanOf(HANDLE, header, withNotice(''))).toEqual([`${FILE}#photo.failure`]);
    expect(scanOf(HANDLE, header, withNotice('', 'props.failure'))).toEqual([`${FILE}#photo.failure`]);
    expect(scanOf(HANDLE, header, withNotice(' answers'))).toEqual([]);
  });

  it('sees it in a window too, whose main button is away from it though its «Retry» is on it', () => {
    const window = '<FormModal @submit="save"><PhotoNotice :failure="photo.failure.value" @retry="save" /><ion-input /></FormModal>';
    expect(scanOf(HANDLE, window, withNotice(''))).toEqual([`${FILE}#photo.failure`]);
    expect(scanOf(HANDLE, window, withNotice(' answers'))).toEqual([]);
  });

  it('leaves alone a component handed what no press writes, or what a composable from outside the hub reads', () => {
    const header = '<header><ion-button @click="save">Save</ion-button></header><PhotoNotice :failure="photo.failure.value" />';
    expect(scanOf(HANDLE, header.replace('photo.failure.value', 'loadFailure'), withNotice(''))).toEqual([]);
    const read = HANDLE.replace("import { usePhotoSave } from '../lib/photo';", "import { usePhotoSave } from '@erplora/ui/sdk';");
    expect(scanOf(read, header, withNotice(''))).toEqual([]);
  });

  it('leaves alone a component that only holds a notice among other things: it is judged in its own file', () => {
    const holder = { ...SAVES, [NOTICE]: page('const props = defineProps<{ failure: { reason: string } | null }>();', '<div><InlineFeedback v-if="failure" tone="warning">{{ failure.reason }}</InlineFeedback><ion-input /></div>') };
    expect(scanOf(HANDLE, '<header><ion-button @click="save">Save</ion-button></header><PhotoNotice :failure="photo.failure.value" />', holder)).toEqual([]);
  });
});
