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
