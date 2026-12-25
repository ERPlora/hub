// A filter that searches the server (`lookup`) holds an id or a key, and the address brings it back with nobody having
// searched for it: every list takes such a filter from `useSearchedFilter`, which reads its name. A list that wrote its
// own search (`load`) showed «01a2aba3-32bd-…» as the supplier after a reload.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { frontendSources, HUB, hubFrontends, scriptBlocks } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

const THE_PIECE = 'base/frontend/lib/searched-filter.ts';

/** Whether `node` writes a searched filter: `type: 'lookup'` with a `load` of its own. */
function searches(node: ts.Node): node is ts.ObjectLiteralExpression {
  if (!ts.isObjectLiteralExpression(node)) return false;
  const named = new Map(node.properties.flatMap((prop) => (prop.name && ts.isIdentifier(prop.name) ? [[prop.name.text, prop] as const] : [])));
  return named.has('load') && /['"`]lookup['"`]/.test(named.get('type')?.getText() ?? '');
}

/** The lines of `text` (the file `path`) that write a searched filter of their own. */
function ownLookups(text: string, path: string): number[] {
  if (!text.includes('lookup')) return [];
  return scriptBlocks(text, path).flatMap(({ code, offset }) => {
    const file = ts.createSourceFile('made.ts', code, ts.ScriptTarget.Latest, true);
    const found: number[] = [];
    const visit = (node: ts.Node): void => {
      if (searches(node)) found.push(file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1 + offset);
      ts.forEachChild(node, visit);
    };
    visit(file);
    return found;
  });
}

describe('guardrail: a searched filter says the name of what it holds', () => {
  it('finds a filter written by hand, however it is written, and never one of the common piece', () => {
    const page = [
      '<script setup lang="ts">',
      "const a = { type: 'lookup', load };",
      "const b = { key: 'b', type: 'lookup' as const, ...selected(), load: async () => [] };",
      "const c = { type: 'lookup', async load() { return []; } };",
      "const d = { ...bySupplier.value, type: 'lookup', key: 'supplier_id' };",
      "const e = { type: 'select', load };",
      '</script>',
    ].join('\n');
    expect(ownLookups(page, `${HUB}/apps/made/frontend/pages/Made.vue`)).toEqual([2, 3, 4]);
  });

  it('every list of the Hub takes it from the common piece', async () => {
    const listed = await Promise.all(hubFrontends({ ui: false }).map(async ({ dir }) => frontendSources(dir).catch(() => [])));
    const files = listed.flat().filter((file) => !file.endsWith('.test.ts'));
    const read = await readTexts(files);
    const found = files.flatMap((file, index) => ownLookups(read[index], file).map((line) => `${file.slice(HUB.length + 1)}:${line}`));
    expect(found.filter((one) => !one.startsWith(`${THE_PIECE}:`))).toEqual([]);
    expect(found.filter((one) => one.startsWith(`${THE_PIECE}:`))).toHaveLength(1);
  }, NO_CLOCK);
});
