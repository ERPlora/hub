// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { unseenAnswers } from './unseen-answers';

const FILE = 'apps/x/frontend/pages/NotePage.vue';
const page = (script: string, template: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;
const scanOf = (script: string, template: string): string[] => {
  const source = page(script, template);
  return unseenAnswers(FILE, (path) => (path === FILE ? source : undefined));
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
