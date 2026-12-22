// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { heldNotices } from './held-notices';

const FILE = 'apps/x/frontend/components/NoteSheet.vue';

const form = (script: string, template: string): string => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`;
const scanOf = (source: string): string[] => heldNotices(FILE, (path) => (path === FILE ? source : undefined));
const count = (...sources: string[]): number[] => sources.map((source) => scanOf(source).length);

const FIELD = '<ion-input v-model="note" name="note" />';
const KEPT = "const failure = ref('');\nasync function save() {\n  failure.value = 'No';\n}";
const COMMAND = "const save = useCommand('x.note.save');";
const notice = (condition: string, words: string): string => `<InlineFeedback v-if="${condition}" tone="danger">{{ ${words} }}</InlineFeedback>`;

describe('heldNotices: a red notice of a form that no change takes away (hub#3322)', () => {
  it('says where it is and what it is painted from', () => {
    expect(scanOf(form(KEPT, `<form>\n${notice('failure', 'failure')}\n${FIELD}\n</form>`))).toEqual([
      `${FILE}:10: <InlineFeedback> says failure, which stays after what was typed is corrected: paint it while showsError of useFormRefusal (or useRefusal) says so`,
    ]);
  });

  it('sees a command’s error, straight, taken apart, picked among two and through a computed value', () => {
    const straight = form(COMMAND, `<form>${notice('save.error.value', 'save.error.value.message')}${FIELD}</form>`);
    const apart = form("const { run, error: refused } = useCommand('x.note.save');", `<form>${notice('refused', 'refused.message')}${FIELD}</form>`);
    const picked = form(
      "const add = useCommand('x.a');\nconst change = useCommand('x.b');\nconst command = computed(() => (props.id ? change : add));",
      `<form>${notice('command.value.error.value', 'command.value.error.value.message')}${FIELD}</form>`,
    );
    const derived = form(`${COMMAND}\nconst said = computed(() => save.error.value?.message ?? '');`, `<form>${notice('said', 'said')}${FIELD}</form>`);
    expect(count(straight, apart, picked, derived)).toEqual([1, 1, 1, 1]);
  });

  it('sees one a sheet with only taps paints, one said by its heading and one that is a plain alert', () => {
    const sheet = form(KEPT, `<PosSheet>${notice('failure', 'failure')}<ion-button @click="save">OK</ion-button></PosSheet>`);
    const heading = form(KEPT, `<form><InlineFeedback v-if="failure" tone="danger" :heading="failure" />${FIELD}</form>`);
    const alert = form(KEPT, `<form><p v-if="failure" role="alert">{{ failure }}</p>${FIELD}</form>`);
    expect(count(sheet, heading, alert)).toEqual([1, 1, 1]);
  });

  it('sees the reason of the whole try a page hands a form, not the one of a field under it', () => {
    const handed = 'const props = defineProps<{ error?: string }>();';
    const whole = form(handed, `<form>${notice('error', 'error')}${FIELD}</form>`);
    const ofAField = form(handed, `<div>${FIELD}<p v-if="error" role="alert">{{ error }}</p></div>`);
    expect(count(whole, ofAField)).toEqual([1, 0]);
  });

  it('lets through one painted while showsError says so', () => {
    const guarded = form(
      `${COMMAND}\nconst { showsError } = useFormRefusal(useTemplateRef('form'), save.error);`,
      `<form ref="form">${notice('save.error.value && showsError', 'save.error.value.message')}${FIELD}</form>`,
    );
    const derived = form(
      `${COMMAND}\nconst refusal = useFormRefusal(useTemplateRef('form'), save.error);\nconst said = computed(() => (refusal.showsError.value ? save.error.value?.message : ''));`,
      `<form ref="form">${notice('said', 'said')}${FIELD}</form>`,
    );
    expect(count(guarded, derived)).toEqual([0, 0]);
  });

  it('lets through one the form empties on a change, not one it empties only when it opens', () => {
    const watched = form(`${KEPT}\nwatch(note, () => {\n  failure.value = '';\n});`, `<form>${notice('failure', 'failure')}${FIELD}</form>`);
    const handled = form(
      `${KEPT}\nfunction edit(value: string) {\n  failure.value = '';\n}`,
      `<form>${notice('failure', 'failure')}<ion-input :value="note" @ion-input="edit($event.detail.value)" /></form>`,
    );
    const onOpen = form(`${KEPT}\nwatch(open, () => {\n  failure.value = '';\n});`, `<form>${notice('failure', 'failure')}${FIELD}</form>`);
    expect(count(watched, handled, onOpen)).toEqual([0, 0, 1]);
  });

  it('asks nothing of a page where the person answers nothing, nor of a notice that is no reason of a try', () => {
    const page = form(KEPT, `<section>${notice('failure', 'failure')}<ion-button @click="save">OK</ion-button></section>`);
    const warning = form(KEPT, `<form><InlineFeedback v-if="failure" tone="warning">{{ failure }}</InlineFeedback>${FIELD}</form>`);
    expect(count(page, warning)).toEqual([0, 0]);
  });
});
