// The server says what is wrong with a range (a maximum below the minimum, an end before the start) under one of its
// ends, and the person may correct it from the other end. A form only takes that reason away then if it names the two
// ends in `ranges` (FormModal's, or useFormRefusal's). This guard reads the windows and forms of base and of every app
// that paint a refusal: two of their fields named as the ends of a range have to be declared as one.
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const DECLARE =
  'a form with the two ends of a range names them in `ranges` (`:ranges="[[start, end]]"` on FormModal, or ' +
  '`useFormRefusal(form, error, { ranges })`), so correcting one end takes away what the server said under the other';

/** The end each name of a range's start can have: `min_choices` → `max_choices`, `valid_from` → `valid_until`. */
const ENDS: readonly [RegExp, readonly string[]][] = [
  [/^min_(\w+)$/, ['max_$1']],
  [/^(\w+)_from$/, ['$1_until', '$1_to']],
  [/^start(s?)$/, ['end$1']],
  [/^start(s?)_(\w+)$/, ['end$1_$2']],
  [/^(\w+)_start$/, ['$1_end']],
];

const FIELD_NAME = /(?<![\w:.-])name="(\w+)"/g;

/** The pairs of field names of `names` that are the start and the end of a range. */
export function rangesIn(names: readonly string[]): [string, string][] {
  const present = new Set(names);
  return [...present].flatMap((start) =>
    ENDS.flatMap(([pattern, ends]) =>
      pattern.test(start) ? ends.map((end) => start.replace(pattern, end)).filter((end) => present.has(end)).map((end): [string, string] => [start, end]) : [],
    ),
  );
}

const declares = (text: string, [start, end]: [string, string]): boolean =>
  /\branges\b/.test(text) && new RegExp(`\\[\\s*'${start}'\\s*,\\s*'${end}'\\s*\\]`).test(text);

/** The lines of `text` (the file `file`, a form that paints a refusal) naming the end of a range it does not declare. */
export function undeclaredRanges(text: string, file: string): number[] {
  if (!file.endsWith('.vue') || !(text.includes('<FormModal') || text.includes('useFormRefusal('))) return [];
  const names = [...text.matchAll(FIELD_NAME)].map(([, name]) => name);
  const missing = new Set(rangesIn(names).filter((pair) => !declares(text, pair)).map(([, end]) => end));
  return templateLinesWhere(text, file, (line) => [...line.matchAll(FIELD_NAME)].some(([, name]) => missing.has(name)));
}

describe('guardrail: a form names the ends of its ranges', () => {
  it('tells the ends of a range by their names', () => {
    const names = ['name', 'min_choices', 'max_choices', 'valid_from', 'valid_until', 'blocked_from', 'blocked_to', 'start', 'end'];
    expect(rangesIn([...names, 'start_date', 'end_date', 'shift_start', 'shift_end', 'min_party', 'max_covers']).sort()).toEqual(
      [
        ['blocked_from', 'blocked_to'],
        ['min_choices', 'max_choices'],
        ['shift_start', 'shift_end'],
        ['start', 'end'],
        ['start_date', 'end_date'],
        ['valid_from', 'valid_until'],
      ].sort(),
    );
  });

  it('finds the end of an undeclared range, and lets a declared one be', () => {
    const fields = ['<FormModal :ranges="ranges">', '<DecimalInput name="min_choices" />', '<DecimalInput name="max_choices" />'];
    const dates = ['<DateField name="valid_from" />', '<DateField name="valid_until" />', '</FormModal>'];
    const component = (script: string) => ['<template>', ...fields, ...dates, '</template>', '<script setup lang="ts">', script, '</script>'].join('\n');
    const file = join(HUB, 'apps', 'demo', 'frontend', 'Planted.vue');
    expect(undeclaredRanges(component("const ranges = [['min_choices', 'max_choices']];"), file)).toEqual([6]);
    expect(undeclaredRanges(component("const ranges = [['min_choices', 'max_choices'], ['valid_from', 'valid_until']];"), file)).toEqual([]);
    expect(undeclaredRanges(component('').replace('<FormModal :ranges="ranges">', '<form>').replace('</FormModal>', '</form>'), file)).toEqual([]);
  });

  it('every form of base and of the apps declares its ranges', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), undeclaredRanges), DECLARE).toEqual({});
  }, NO_CLOCK);
});
