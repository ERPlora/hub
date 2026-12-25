// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { offActions, offChoices } from './off-controls';

const choices = (template: string, code = ''): string[] =>
  offChoices('W.vue', () => `<script setup lang="ts">\n${code}\n</script>\n<template>\n${template}\n</template>`);
const actions = (code: string): string[] => offActions('w.ts', code);

describe('offChoices', () => {
  it('finds a choice of a form that is off, by what turns it off', () => {
    expect(choices('<ion-select :disabled="!candidates.length" />')).toEqual(['W.vue#!candidates.length']);
    expect(choices('<ion-segment><ion-segment-button value="live" :disabled="!data.live_allowed" /></ion-segment>')).toEqual([
      'W.vue#!data.live_allowed',
    ]);
    expect(choices('<ion-toggle :disabled="locked" /><ion-checkbox :disabled="row.done" /><ion-radio :disabled="taken" />')).toEqual([
      'W.vue#locked',
      'W.vue#row.done',
      'W.vue#taken',
    ]);
  });

  it('writes what its names work out after it, so a condition added inside is another entry', () => {
    expect(choices('<ion-select :disabled="!ready" />', 'const ready = computed(() => !!country.value && !!category.value);')).toEqual([
      'W.vue#!ready · ready: !!country.value && !!category.value',
    ]);
  });

  it('leaves one that only waits for something running, and a field that is not a choice', () => {
    expect(choices('<ion-select :disabled="pending" /><ion-toggle :disabled="update.pending.value" />')).toEqual([]);
    expect(choices('<ion-input :disabled="locked" /><ion-select disabled />')).toEqual([]);
  });

  it('leaves one whose helper text says why while it is off, by the same condition', () => {
    expect(choices('<ion-select :disabled="fixed" :helper-text="fixed ? $t(\'fixed\') : undefined" />')).toEqual([]);
    expect(choices('<ion-select :disabled="!candidates.length" :helper-text="candidates.length ? undefined : why" />')).toEqual([]);
    expect(choices('<ion-select :disabled="!canBeGeneral" :helper-text="$t(\'general\')" />')).toEqual(['W.vue#!canBeGeneral']);
    expect(choices('<ion-select :disabled="props.locked" :helper-text="props.hint" />')).toEqual(['W.vue#props.locked']);
  });

  it('does not take a word of the language they both use for the reason: undefined, null, true or false', () => {
    expect(choices('<ion-select :disabled="rows === undefined" :helper-text="other ? $t(\'a\') : undefined" />')).toEqual([
      'W.vue#rows === undefined',
    ]);
    expect(choices('<ion-toggle :disabled="picked === null" :helper-text="hint ?? null" />')).toEqual(['W.vue#picked === null']);
    expect(choices('<ion-toggle :disabled="ready !== true" :helper-text="open === true ? hint : \'\'" />')).toEqual(['W.vue#ready !== true']);
  });

  it('reads nothing in a file without a template', () => {
    expect(offChoices('w.ts', () => 'export const x = 1;')).toEqual([]);
  });
});

describe('offActions', () => {
  it('finds a row action that is off, by what turns it off', () => {
    expect(actions("const actions = [{ id: 'book', disabled: (row) => !row.is_active, icon: 'calendar' }];")).toEqual([
      'w.ts#!row.is_active',
    ]);
    expect(actions('const a = { id, disabled: (row: AppointmentRow) => !allows(id, row) };')).toEqual(['w.ts#!allows(id, row)']);
  });

  it('reads a condition that spans lines and brackets to its end, and one that is not a function', () => {
    const code = "disabled: (row) =>\n  waitsFor(state, row) ||\n  !(canOn(row) || canOff(row)),\n  pinned: true";
    expect(actions(code)).toEqual(['w.ts#waitsFor(state, row) || !(canOn(row) || canOff(row))']);
    expect(actions('{ disabled: file.ready.value === false }')).toEqual(['w.ts#file.ready.value === false']);
  });

  it('leaves what a comment says', () => {
    expect(actions('// a button that stays aria-disabled: the tap answers, never dies\nconst a = 1;')).toEqual([]);
    expect(actions('/* disabled: (row) => row.done */ const a = 1;')).toEqual([]);
  });

  it('leaves a type, a plain true or false, and an action that only waits for something running', () => {
    expect(actions('interface A {\n  disabled?: boolean;\n  other: string;\n}\nconst b = { disabled: false };')).toEqual([]);
    expect(actions("{ id: 'x', disabled: () => props.busy, label }")).toEqual([]);
  });
});
