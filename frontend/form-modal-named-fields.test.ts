// @vitest-environment node
// A field of a FormModal window named after what it sends (`name="password"`) paints the server's reason for it under
// itself (`:error-text="fieldErrors.password"`): one that does not leaves its reason on top of the window, with the
// field unmarked, and the person cannot tell what to correct. A reason the window writes apart (`{{ fieldErrors.k }}`)
// counts as painted, and so does one a function of its script reads (`:error-text="nameError(fieldErrors)"`).
import { describe, expect, it } from 'vitest';

import { bound, read, SOURCES, walk, windows } from './__tests__/form-modal-field-names';

type Element = Parameters<Parameters<typeof walk>[1]>[0];

/** Ionic's fields that show an `error-text` under themselves. */
const PAINTING_FIELDS = new Set(['ion-input', 'ion-textarea', 'ion-select']);

function plainName(element: Element): string | undefined {
  for (const p of element.props) if (p.type === 6 && p.name === 'name') return p.value?.content || undefined;
  return undefined;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whether `text` reads `key` of the refusal held in `refusal`: `fieldErrors.key`, `fieldErrors['key']` or a helper's
 *  `fieldError(fieldErrors, 'key')`. */
function readsKey(text: string, refusal: string, key: string): boolean {
  const k = escapeRegExp(key);
  return new RegExp(`\\b${refusal}\\b`).test(text) && new RegExp(`\\.${k}\\b|['"\`]${k}['"\`]`).test(text);
}

/** Whether `script` reads `key` straight off the refusal: `fieldErrors.key`, `fieldErrors?.key` or `fieldErrors['key']`. */
function readsKeyOff(script: string, refusal: string, key: string): boolean {
  const k = escapeRegExp(key);
  return new RegExp(`\\b${refusal}\\s*(\\?\\.|\\.)\\s*${k}\\b|\\b${refusal}\\s*\\[\\s*['"]${k}['"]\\s*\\]`).test(script);
}

/** Every named field of a window in `source` that never paints its reason, as `<file>:<line>: name="<k>"`. */
export function silentFields(file: string, source: string): string[] {
  const template = read(source);
  if (!template) return [];
  const found: string[] = [];
  for (const reach of windows(template.nodes)) {
    const written = [...source.matchAll(/\{\{([^}]*)\}\}/g)].map((match) => match[1]);
    const script = template.scripts.map((block) => block.content).join('\n');
    walk(reach.nodes, (element) => {
      const key = PAINTING_FIELDS.has(element.tag) ? plainName(element) : undefined;
      if (!key) return;
      const own = bound(element, 'error-text') ?? '';
      if ([own, ...written].some((text) => readsKey(text, reach.refusal, key))) return;
      if (new RegExp(`\\w\\s*\\([^)]*\\b${reach.refusal}\\b`).test(own) && readsKeyOff(script, 'fieldErrors', key)) return;
      found.push(`${file}:${element.loc.start.line}: name="${key}"`);
    });
  }
  return found;
}

const windowWith = (field: string): string => `<template>
  <FormModal :error="error">
    <template #default="{ fieldErrors }">
      ${field}
    </template>
  </FormModal>
</template>`;

describe('the named fields of a FormModal window paint the server’s reason for them', () => {
  it('finds a named field that paints nothing, and accepts one that paints its reason under it or apart', () => {
    expect(silentFields('W.vue', windowWith('<ion-input name="password" />'))).toEqual(['W.vue:4: name="password"']);
    expect(silentFields('W.vue', windowWith('<ion-input name="password" :error-text="fieldErrors.password" />'))).toEqual([]);
    expect(silentFields('W.vue', windowWith(`<ion-input name="to" :error-text="fieldError(fieldErrors, 'to')" />`))).toEqual([]);
    expect(silentFields('W.vue', windowWith('<ion-select name="method_id" /><p>{{ fieldErrors.method_id }}</p>'))).toEqual([]);
    const helper = '<script setup lang="ts">\nconst nameError = (fieldErrors) => fieldErrors.name;\n</script>\n';
    expect(silentFields('W.vue', helper + windowWith('<ion-input name="name" :error-text="nameError(fieldErrors)" />'))).toEqual([]);
    expect(silentFields('W.vue', helper + windowWith('<ion-input name="title" :error-text="nameError(fieldErrors)" />'))).toEqual(['W.vue:7: name="title"']);
    expect(silentFields('W.vue', windowWith('<ion-input name="password" :error-text="fieldErrors.address" />'))).toEqual(['W.vue:4: name="password"']);
    expect(silentFields('W.vue', windowWith(`<ion-select name="method_id" :error-text="fieldErrors.sale" :class="{ 'ion-invalid': fieldErrors.method_id }" />`))).toEqual([
      'W.vue:4: name="method_id"',
    ]);
  });

  it('no window of the hub leaves a named field without its reason', () => {
    expect([...SOURCES].flatMap(([file, source]) => silentFields(file, source))).toEqual([]);
  });
});
