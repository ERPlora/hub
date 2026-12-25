// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { joinedLines, multilineFields } from './written-lines';

const FIELDS = new Set(['note', 'notes', 'description']);
const PATH = 'apps/x/frontend/components/Card.vue';

/** A component with `template`, `script` and `style`, beside the `files` it imports, as the scan reads them. */
function scan(template: string, { script = '', style = '', files = {} as Record<string, string> } = {}): string[] {
  const source = `<script setup lang="ts">\n${script}\n</script>\n<template>${template}</template>\n<style scoped>${style}</style>`;
  return joinedLines(PATH, FIELDS, (path) => (path === PATH ? source : files[path]));
}

describe('joinedLines: a text written in several lines, painted as one', () => {
  it('sees it in an element that joins its lines, alone, after a label and as the value of a message', () => {
    expect(scan('<p>{{ order.note }}</p>')).toEqual([`${PATH}: order.note`]);
    expect(scan("<p>{{ $t('x.note') }}: {{ order.note }}</p>")).toEqual([`${PATH}: order.note`]);
    expect(scan("<p>{{ $t('x.said', { text: data?.notes }) }}</p>")).toEqual([`${PATH}: $t('x.said', { text: data?.notes })`]);
  });

  it('lets through one whose element, or one around it, keeps the lines: the shared class or a rule of its own', () => {
    expect(scan('<p class="written-lines">{{ order.note }}</p>')).toEqual([]);
    expect(scan('<div class="written-lines"><b>{{ order.note }}</b></div>')).toEqual([]);
    expect(scan('<p class="card__note">{{ order.note }}</p>', { style: '.card__note { margin: 0; white-space: pre-line; }' })).toEqual([]);
    expect(scan('<pre>{{ order.note }}</pre>')).toEqual([]);
  });

  it('is not misled by the rule of another class, nor by one that joins them', () => {
    const style = '.card__note-meta { white-space: pre-line; } .card__note { white-space: normal; }';
    expect(scan('<p class="card__note">{{ order.note }}</p>', { style })).toHaveLength(1);
  });

  it('reads the rules of a stylesheet the component imports', () => {
    const files = { 'apps/x/frontend/components/card.css': '.card__note { white-space: pre-wrap; }' };
    expect(scan('<p class="card__note">{{ order.note }}</p>', { script: "import './card.css';", files })).toEqual([]);
  });

  it('follows it into the component of the hub it is handed to', () => {
    const child = (inner: string) => ({ 'apps/x/frontend/components/Dish.vue': `<template>${inner}</template>` });
    const script = "import Dish from './Dish.vue';";
    const template = '<Dish :short-text="dish.description" />';
    expect(scan(template, { script, files: child('<p>{{ shortText }}</p>') })).toEqual([`${PATH}: <Dish :short-text="dish.description">`]);
    expect(scan(template, { script, files: child('<p class="written-lines">{{ shortText }}</p>') })).toEqual([]);
  });

  it('sees it as the value of a row of label and value, painted by a loop', () => {
    const script = "const rows = [[t('x.note'), order.note], [t('x.day'), order.day]];";
    const loop = (attributes: string) => `<div v-for="[label, value] in rows"><dt>{{ label }}</dt><dd ${attributes}>{{ value }}</dd></div>`;
    expect(scan(loop(''), { script })).toEqual([`${PATH}: a row's value`]);
    expect(scan(loop('class="written-lines"'), { script })).toEqual([]);
  });

  it('is not misled by a key of a message, a field’s own refusal nor a name that only looks like it', () => {
    expect(scan("<p>{{ $t('x.notes.heading') }}</p><p>{{ fieldErrors.notes }}</p><p>{{ order.notes_count }}</p>")).toEqual([]);
    expect(scan('<ion-textarea :value="form.notes" />')).toEqual([]);
  });
});

describe('multilineFields: what the hub writes in a box of several lines', () => {
  it('knows them from the boxes themselves and from the models, with no list to keep', () => {
    const fields = multilineFields();
    for (const name of ['note', 'notes', 'description', 'reason', 'allergies', 'cancellation_policy', 'welcome_message', 'void_reason']) {
      expect(fields, name).toContain(name);
    }
  });
});
