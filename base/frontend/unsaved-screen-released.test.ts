// A screen that asks «Discard changes?» lets go of what was discarded: Ionic keeps its page mounted under the screen
// opened over it and shows that same page when its address is opened again. `itReleasesOnLeave` is the common test of it,
// and this guard asks it of every page: from each page it follows what the page imports to the parts that ask before
// they are left (`useUnsavedScreen`, or `useSettingsForm`, which signs up on its own), and the tests beside the page call
// the common test at least once for each. So a new screen that asks, or a new part of one, is caught before what was
// discarded comes back. Only the parts listed in NOT_LEFT_WITH_THE_PAGE need no test of their own on their page; an entry
// that no longer asks fails, and none goes in to let a page keep what was discarded.
import { dirname, join, normalize, relative } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { NO_CLOCK } from '../../vitest.load';
import { findingsByApp, HUB, hubFrontends, linesWhere, scriptBlocks } from './__tests__/frontend-sources';
import { callsBeside } from './__tests__/tests-beside';

const PROVE_IT =
  'let go of what was discarded on the way out (onLeftUnsaved; useSettingsForm already does) and prove it with itReleasesOnLeave in a test beside the page, once for each part that asks';

const NOT_LEFT_WITH_THE_PAGE: Record<string, string> = {
  'apps/sales_order/frontend/components/OrderPanel.vue': 'it holds the draft of its page, NewOrderPage, which asks for it too and has the test',
  'apps/service/frontend/components/ServiceProfessionals.vue':
    'it lives in the window of a service, which asks before it closes and opens again from what is saved: ServiceFormModal.professionals.test.ts',
};

const ASKERS = new Set(['useUnsavedScreen', 'useSettingsForm']);
const PAGE = /\/frontend\/pages\/[^/]+\.vue$/;

const calls = (text: string, name: string, functions: Set<string>): number =>
  linesWhere(text, name, (node) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && functions.has(node.expression.text)).length;

/** The modules `text` (the file `name`) imports by a relative path, also on demand; not those it takes only types from. */
export function importsOf(text: string, name: string): string[] {
  return scriptBlocks(text, name).flatMap(({ code }) => {
    const { importedFiles } = ts.preProcessFile(code.replace(/^import type\b[\s\S]*?;$/gm, ''), true, true);
    return importedFiles.map((imported) => imported.fileName).filter((path) => path.startsWith('.'));
  });
}

/** The files `file` reaches in `sources` (path from the hub's root → text) through what it imports, itself first. */
export function reachedFrom(file: string, sources: Map<string, string>): string[] {
  const reached = new Set([file]);
  for (const from of reached) {
    for (const path of importsOf(sources.get(from) ?? '', from)) {
      const to = normalize(join(dirname(from), path));
      const found = [to, `${to}.ts`, `${to}/index.ts`].find((candidate) => sources.has(candidate));
      if (found) reached.add(found);
    }
  }
  return [...reached];
}

/** How many times each page of `sources` has to pass the common test: once for each call that asks, its own or of a part
 *  it reaches, but those `exempt`; at least once when the page lets go by itself (`onLeftUnsaved`). */
export function releasesToProve(sources: Map<string, string>, exempt: Record<string, string> = {}): Map<string, number> {
  const asks = new Map([...sources].map(([file, text]) => [file, file in exempt ? 0 : calls(text, file, ASKERS)]));
  const pages = [...sources.keys()].filter((file) => PAGE.test(file));
  const needed = pages.map((page): [string, number] => {
    const parts = reachedFrom(page, sources).reduce((sum, file) => sum + (asks.get(file) ?? 0), 0);
    return [page, Math.max(parts, Math.min(1, calls(sources.get(page) ?? '', page, new Set(['onLeftUnsaved']))))];
  });
  return new Map(needed.filter(([, count]) => count > 0));
}

/** The sources of base's and the apps' frontends, by their path from the hub's root. */
async function hubSources(): Promise<Map<string, string>> {
  const sources = new Map<string, string>();
  await findingsByApp(hubFrontends({ ui: false }), (text, file) => {
    sources.set(relative(HUB, file), text);
    return [];
  });
  return sources;
}

describe('guardrail: every page that asks before it is left lets go of what was discarded', () => {
  const vue = (script: string) => `<script setup lang="ts">\n${script}\n</script>`;
  const at = (path: string) => `apps/x/frontend/${path}`;
  const needed = (files: Record<string, string>, exempt?: Record<string, string>) =>
    Object.fromEntries(releasesToProve(new Map(Object.entries(files).map(([path, script]) => [at(path), path.endsWith('.vue') ? vue(script) : script])), exempt));

  it('a page that asks by itself has it to prove, also with a settings form or letting go for a part it does not import', () => {
    expect(needed({ 'pages/A.vue': 'useUnsavedScreen(dirty);' })).toEqual({ [at('pages/A.vue')]: 1 });
    expect(needed({ 'pages/A.vue': 'const s = useSettingsForm<A, B>(data, command);\nuseUnsavedScreen(dirty);' })).toEqual({ [at('pages/A.vue')]: 2 });
    expect(needed({ 'pages/A.vue': 'onLeftUnsaved(() => undefined);' })).toEqual({ [at('pages/A.vue')]: 1 });
    expect(needed({ 'pages/A.vue': '// useUnsavedScreen(dirty);' })).toEqual({});
  });

  it('a page has to prove it for each part that asks, however deep, on demand or in a composable', () => {
    const files = {
      'pages/A.vue': "import Panel from '../components/Panel.vue';\nconst Late = lazy(() => import('../components/Late.vue'));\nonLeftUnsaved(release);",
      'components/Panel.vue': "import { useNote } from '../lib/note';",
      'components/Late.vue': 'useSettingsForm(data, command);',
      'lib/note.ts': 'export const useNote = () => useUnsavedScreen(dirty);',
      'pages/B.vue': "import type Panel from '../components/Panel.vue';",
    };
    expect(needed(files)).toEqual({ [at('pages/A.vue')]: 2 });
    expect(needed(files, { [at('components/Late.vue')]: 'why' })).toEqual({ [at('pages/A.vue')]: 1 });
  });

  it('every one proves it, once for each part that asks', async () => {
    const short = [...releasesToProve(await hubSources(), NOT_LEFT_WITH_THE_PAGE)]
      .map(([page, count]) => ({ page, asks: count, proven: callsBeside(page, 'itReleasesOnLeave') }))
      .filter(({ asks, proven }) => proven < asks);
    expect(short, PROVE_IT).toEqual([]);
  }, NO_CLOCK);

  it('every part that asks is on a page this guard reads, and the ones listed still ask', async () => {
    const sources = await hubSources();
    const asking = [...sources].filter(([file, text]) => calls(text, file, ASKERS) > 0).map(([file]) => file);
    const onPages = new Set([...sources.keys()].filter((file) => PAGE.test(file)).flatMap((page) => reachedFrom(page, sources)));
    expect(asking.filter((file) => !onPages.has(file))).toEqual([]);
    expect(Object.keys(NOT_LEFT_WITH_THE_PAGE).filter((file) => !asking.includes(file))).toEqual([]);
  }, NO_CLOCK);
});
