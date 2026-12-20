// The server says what is wrong with a range (a maximum below the minimum, an end before the start, a red warning
// before the amber one) under one of its ends, and the person may correct it from the other end. A form only takes that
// reason away then if it names the two ends in `ranges` (FormModal's, useFormRefusal's or useSettingsForm's), and if
// the field of each end carries that end's name, which is how the form tells which one changed. This guard reads the
// windows, forms and settings pages of base and of every app that paint a refusal: two of their fields named as the
// ends of a range have to be declared as one, and a field bound to a declared end has to carry its name.
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const DECLARE =
  'a form with the two ends of a range names them in `ranges` (`:ranges="[[start, end]]"` on FormModal, ' +
  '`useFormRefusal(form, error, { ranges })` or `useSettingsForm(data, command, { ranges })`), and the field bound ' +
  'to each end carries its `name`, so correcting one end takes away what the server said under the other';

/** The end each name of a range's start can have: `min_choices` → `max_choices`, `valid_from` → `valid_until`. */
const ENDS: readonly [RegExp, readonly string[]][] = [
  [/^min_(\w+)$/, ['max_$1']],
  [/^(\w+)_from$/, ['$1_until', '$1_to']],
  [/^start(s?)$/, ['end$1']],
  [/^start(s?)_(\w+)$/, ['end$1_$2']],
  [/^(\w+)_start$/, ['$1_end']],
  [/^(\w+)_start_(\w+)$/, ['$1_end_$2']],
  [/^(\w+_)?warning(_\w+)?$/, ['$1critical$2']],
];

const FIELD_NAME = /(?<![\w:.-])name="(\w+)"/g;
/** A settings page names its fields in its script, as the keys of its form. */
const QUOTED = /'(\w+)'/g;
const DECLARED = /\branges\b["\s:=]*(\[\s*\[[^\]]*\](?:\s*,\s*\[[^\]]*\])*\s*\])/g;
const PAIR = /\[\s*'(\w+)'\s*,\s*'(\w+)'\s*\]/g;
const TAG = /<[A-Za-z][\w.-]*(?=[\s/>])(?:"[^"]*"|'[^']*'|[^>"'])*>/g;
/** The property of the draft a field is bound to: `:model-value="draft.start"` → `start`. */
const BOUND = /(?::model-value|:value|v-model)="[\w.]*\.(\w+)"/;

const namesIn = (text: string, pattern: RegExp): string[] => [...text.matchAll(pattern)].map(([, name]) => name);

/** The pairs of field names of `names` that are the start and the end of a range. */
export function rangesIn(names: readonly string[]): [string, string][] {
  const present = new Set(names);
  return [...present].flatMap((start) =>
    ENDS.flatMap(([pattern, ends]) =>
      pattern.test(start) ? ends.map((end) => start.replace(pattern, end)).filter((end) => present.has(end)).map((end): [string, string] => [start, end]) : [],
    ),
  );
}

/** The pairs `text` declares in its `ranges`, as `start end`. */
const declaredIn = (text: string): Set<string> =>
  new Set([...text.matchAll(DECLARED)].flatMap(([, list]) => [...list.matchAll(PAIR)].map(([, start, end]) => `${start} ${end}`)));

/** The ends of the ranges among `names` that `text` does not declare. */
function undeclaredEnds(text: string, names: readonly string[]): Set<string> {
  const declared = declaredIn(text);
  return new Set(rangesIn(names).filter(([start, end]) => !declared.has(`${start} ${end}`)).map(([, end]) => end));
}

/** The lines of the template of `text` (the file `file`) holding a field bound to an end of a range it declares, without
 *  that end's name: changing it says nothing the form can tell. */
function unnamedEnds(text: string, file: string): number[] {
  const ends = new Set([...declaredIn(text)].flatMap((pair) => pair.split(' ')));
  const before = text.indexOf('<template>');
  const template = text.slice(before, text.lastIndexOf('</template>'));
  if (before === -1 || ends.size === 0 || !file.endsWith('.vue')) return [];
  return [...template.matchAll(TAG)].flatMap(({ 0: tag, index }) => {
    const bound = BOUND.exec(tag)?.[1];
    const named = bound && new RegExp(`(?<![\\w:.-])name="${bound}"`).test(tag);
    return bound && ends.has(bound) && !named ? [text.slice(0, before + index).split('\n').length] : [];
  });
}

/** The lines of `text` (the file `file`, a form that paints a refusal) naming the end of a range it does not declare,
 *  or holding a field bound to a declared end that does not carry its name. */
export function undeclaredRanges(text: string, file: string): number[] {
  if (/\buseSettingsForm\s*\(/.test(text)) {
    const missing = undeclaredEnds(text, namesIn(text, QUOTED));
    return text.split('\n').flatMap((line, index) => (namesIn(line, QUOTED).some((name) => missing.has(name)) ? [index + 1] : []));
  }
  if (!file.endsWith('.vue') || !(text.includes('<FormModal') || text.includes('useFormRefusal('))) return [];
  const missing = undeclaredEnds(text, namesIn(text, FIELD_NAME));
  const lines = templateLinesWhere(text, file, (line) => namesIn(line, FIELD_NAME).some((name) => missing.has(name)));
  return [...new Set([...lines, ...unnamedEnds(text, file)])].sort((a, b) => a - b);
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

  it('tells the ends of a range a settings page compares', () => {
    const names = ['calendar_start_hour', 'calendar_end_hour', 'timer_warning_minutes', 'timer_critical_minutes', 'warning_minutes', 'critical_minutes'];
    expect(rangesIn(names).sort()).toEqual(
      [
        ['calendar_start_hour', 'calendar_end_hour'],
        ['timer_warning_minutes', 'timer_critical_minutes'],
        ['warning_minutes', 'critical_minutes'],
      ].sort(),
    );
  });

  it('finds the end of a range a settings page does not declare', () => {
    const page = (options: string) =>
      ['<template>', '<form />', '</template>', '<script setup lang="ts">', "const NUMBERS = ['calendar_start_hour', 'slot_interval'] as const;",
        "const END = 'calendar_end_hour';", `const settingsForm = useSettingsForm(data, command, { toForm, numbers: [...NUMBERS, END]${options} });`, '</script>'].join('\n');
    const file = join(HUB, 'apps', 'demo', 'frontend', 'pages', 'SettingsPage.vue');
    expect(undeclaredRanges(page(''), file)).toEqual([6]);
    expect(undeclaredRanges(page(", ranges: [['calendar_start_hour', 'calendar_end_hour']]"), file)).toEqual([]);
  });

  it('finds the end of a declared range whose field carries no name, so changing it is not heard', () => {
    const window = (startName: string) =>
      ['<template>', `<FormModal :ranges="[['start', 'end']]">`, '<DateField :model-value="draft.day" name="start" />',
        `<TimeField\n  :model-value="draft.start"${startName}\n/>`, '<TimeField :model-value="draft.end" name="end" />', '</FormModal>', '</template>'].join('\n');
    const file = join(HUB, 'apps', 'demo', 'frontend', 'Planted.vue');
    expect(undeclaredRanges(window(''), file)).toEqual([4]);
    expect(undeclaredRanges(window('\n  name="start"'), file)).toEqual([]);
  });

  it('every form of base and of the apps declares its ranges', async () => {
    expect(await findingsByApp(hubFrontends({ ui: false }), undeclaredRanges), DECLARE).toEqual({});
  }, NO_CLOCK);
});
