// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { missingNames, silentButtons, unmarkedMissing } from './silent-buttons';

const modal = (props: string, inside = ''): string => `<template>\n<FormModal ${props}>${inside}</FormModal>\n</template>`;
const silent = (source: string): string[] => silentButtons('W.vue', () => source);
const unmarked = (source: string): string[] => unmarkedMissing('W.vue', source, () => source);
const field = (attributes: string): string => `<template #default="{ fieldErrors }"><ion-input ${attributes} /></template>`;

describe('silentButtons', () => {
  it('finds a button off without a word, by what turns it off', () => {
    expect(silent(modal(':submit-disabled="!name.trim()"'))).toEqual(['W.vue#!name.trim()']);
  });

  it('finds one with a hint too, which may be empty while the button is off; not one that marks it on the press', () => {
    expect(silent(modal(':submit-disabled="!name" :submit-hint="hint"'))).toEqual(['W.vue#!name']);
    expect(silent(modal(':missing="missingOf({ name })"'))).toEqual([]);
  });

  it('finds a button of the window’s own footer, but not one that only waits for something running', () => {
    const footer = (held: string): string => `<template #footer="{ submit }"><ion-button :disabled="${held}" /></template>`;
    expect(silent(modal('', footer('pending || !name.trim()')))).toEqual(['W.vue#pending || !name.trim()']);
    expect(silent(modal('', footer('pending || create.pending.value')))).toEqual([]);
  });
});

describe('silentButtons: a sheet of the till or a paper window', () => {
  const sheet = (tag: string, slot: string, held: string): string =>
    `<template>\n<${tag}><ion-button :disabled="inside" /><template #${slot}><ion-button :disabled="${held}" /></template></${tag}>\n</template>`;

  it('reads the button at its foot as a window’s, and not one of its body', () => {
    expect(silent(sheet('PosSheet', 'foot', '!ready || pending'))).toEqual(['W.vue#!ready || pending']);
    expect(silent(sheet('PaperModal', 'footer', '!paper'))).toEqual(['W.vue#!paper']);
    expect(silent(sheet('PosSheet', 'foot', 'pending'))).toEqual([]);
  });

  it('reads the till sheet’s own button, which takes the tap while it waits', () => {
    const foot = (props: string): string => `<template>\n<PosSheet><template #foot><PosSheetConfirm testid="add" ${props} /></template></PosSheet>\n</template>`;
    expect(silent(foot(':disabled="!ready" :waiting="!choice"'))).toEqual(['W.vue#!ready']);
    expect(silent(foot(':disabled="pending" :waiting="!choice"'))).toEqual([]);
  });
});

describe('silentButtons: a reason only in the title', () => {
  const titled = (title: string): string => `<template><div><ion-button :disabled="blocked" :title="${title}" /></div></template>`;

  it('is no reason, since a finger never sees it: the button is read wherever it is', () => {
    expect(silent(titled("blocked ? $t('why') : undefined"))).toEqual(['W.vue#blocked']);
    expect(silent(titled("$t('open')"))).toEqual([]);
    expect(silent(titled("other ? $t('why') : undefined"))).toEqual([]);
  });

  it('is read once, also on a button another rule reads', () => {
    const footer = `<template #footer="{ submit }"><ion-button :disabled="blocked" :title="blocked ? why : undefined" /></template>`;
    expect(silent(modal('', footer))).toEqual(['W.vue#blocked']);
  });
});

describe('silentButtons: what a name works out', () => {
  const script = (code: string, template: string): string => `<script setup lang="ts">\n${code}\n</script>\n${template}`;

  it('writes it after the name, so a condition added inside is another entry', () => {
    const waits = (body: string): string => script(`const waits = computed(() => ${body});`, modal(':submit-disabled="waits"'));
    expect(silent(waits('!business.value'))).toEqual(['W.vue#waits · waits: !business.value']);
    expect(silent(waits('!qty.value.trim() || !business.value'))).toEqual(['W.vue#waits · waits: !qty.value.trim() || !business.value']);
  });

  it('follows the names it is made of, functions too, and leaves a ref by its name', () => {
    const code = "const ready = computed(() => named() && read.value);\nfunction named() {\n  return !!name.value.trim();\n}\nconst read = ref(false);";
    expect(silent(script(code, modal(':submit-disabled="!ready"')))).toEqual(['W.vue#!ready · ready: named() && read.value · named: return !!name.value.trim();']);
  });

  it('a «pending» that also waits for a field is not something running', () => {
    const footer = '<template #footer="{ submit }"><ion-button :disabled="pending" /></template>';
    const window = (body: string): string => script(`const pending = computed(() => ${body});`, modal('', footer));
    expect(silent(window('create.pending.value || update.pending.value'))).toEqual([]);
    expect(silent(window('create.pending.value || !name.value'))).toEqual(['W.vue#pending · pending: create.pending.value || !name.value']);
  });
});

describe('silentButtons: a form that is a page', () => {
  const page = (inside: string, code = ''): string => `<script setup lang="ts">\n${code}\n</script>\n<template><AppPage>${inside}</AppPage></template>`;
  const MARKS = 'const toBook = useMissingFields(() => missingOf({ name }), error);';

  it('finds its submit button off for more than something running', () => {
    const form = (held: string): string => page(`<form @submit.prevent="save"><ion-button type="submit" :disabled="${held}" /></form>`);
    expect(silent(form('update.pending.value || !form.name.trim()'))).toEqual(['W.vue#update.pending.value || !form.name.trim()']);
    expect(silent(form('update.pending.value'))).toEqual([]);
  });

  it('finds every button of a page off for more than something running, whatever turns it off', () => {
    const own = page('<header><ion-button :disabled="openBlocked" @click="open" /></header>');
    expect(silentButtons('apps/x/frontend/pages/P.vue', () => own)).toEqual(['apps/x/frontend/pages/P.vue#openBlocked']);
    expect(silentButtons('apps/x/frontend/components/C.vue', () => own)).toEqual([]);
    expect(silentButtons('apps/x/frontend/pages/P.vue', () => page('<ion-button :disabled="saving" />'))).toEqual([]);
  });

  it('finds any button off in a page that marks what is missing', () => {
    expect(silent(page('<ion-button :disabled="!ready" @click="book" />', MARKS))).toEqual(['W.vue#!ready']);
  });

  it('follows the button into the component that sends the form of such a page', () => {
    const button = (held: string): string => page(`<ion-button :disabled="${held}" @click="emit('submit')" />`);
    const files = (held: string): Record<string, string> => ({
      'pages/P.vue': page('<SendRow @submit="book" />', `import SendRow from '../components/SendRow.vue';\n${MARKS}`),
      'components/SendRow.vue': button(held),
    });
    const read = (held: string) => (path: string) => files(held)[path];
    expect(silentButtons('pages/P.vue', read('pending || !filled'))).toEqual(['components/SendRow.vue#pending || !filled']);
    expect(silentButtons('pages/P.vue', read('pending'))).toEqual([]);
  });

  it('finds one off for a text left blank, wherever it is', () => {
    expect(silent(page('<ion-button :disabled="busy || !name.trim()" @click="save" />'))).toEqual(['W.vue#busy || !name.trim()']);
    expect(silent(page('<ion-button :disabled="!canSave" @click="save" />', 'const canSave = computed(() => name.value.trim().length > 0);'))).toEqual([
      'W.vue#!canSave · canSave: name.value.trim().length > 0',
    ]);
    expect(silent(page('<ion-button :disabled="!hasLines" @click="send" />'))).toEqual([]);
  });
});

describe('missingNames', () => {
  it('reads the fields a window says are missing, but those with words of their own', () => {
    expect(missingNames('missingOf({ name: form.name, date, end: whole || end })')).toEqual(['name', 'date', 'end']);
    expect(missingNames("missingOf({ name: f(a, { b: 1 }), lines: ok }, { lines: t('add') })")).toEqual(['name']);
  });
});

describe('unmarkedMissing', () => {
  const MISSING = ':missing="missingOf({ name })"';
  it('finds a field said missing that nothing marks, or that Ionic would keep to itself', () => {
    expect(unmarked(modal(MISSING, field('name="name"')))).toEqual(['W.vue#name']);
    expect(unmarked(modal(MISSING, field('name="name" :error-text="fieldErrors.name"')))).toEqual(['W.vue#name']);
    expect(unmarked(modal(MISSING, field('name="name" :error-text="fieldErrors.title" :class="invalid(fieldErrors.title)"')))).toEqual(['W.vue#name']);
  });

  it('accepts one marked under itself, written apart or handed to the component that has the field', () => {
    expect(unmarked(modal(MISSING, field('name="name" :error-text="fieldErrors.name" :class="invalid(fieldErrors.name)"')))).toEqual([]);
    expect(unmarked(modal(MISSING, '<template #default="{ fieldErrors }"><small>{{ fieldErrors.name }}</small></template>'))).toEqual([]);
    expect(unmarked(modal(MISSING, '<template #default="{ fieldErrors }"><CustomerForm :errors="fieldErrors" /></template>'))).toEqual([]);
  });
});
