// @vitest-environment node
// Lint of hub-next: the SPA reaches the server only through the SDK (`@erplora/ui/sdk`), so the
// shell entry and every app frontend are linted for raw network globals. Linted for real here, by the hub's ESLint
// in a thread of its own (`lintInThread`).
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { NO_CLOCK } from './vitest.load';
import { inThread } from './vitest.offload';

const HUB_DIR = dirname(fileURLToPath(import.meta.url));
const nodeRequire = createRequire(import.meta.url);

/** A text to lint and the file ESLint lints it as. */
type Lint = readonly [code: string, filePath: string];
/** What ESLint said of each text of a `lintInThread`, in order, and whether it ignores each of its paths. */
interface Found {
  lints: { ruleId: string | null; message: string; line: number }[][];
  ignored: boolean[];
  /** Each object of eslint.config.js: its keys, its files and ignores, and what it sets of the size limits. */
  blocks: { keys: string[]; files: string[] | null; ignores: string[] | null; rules: Record<string, unknown> }[];
}

/** The thread's side: the ESLint at `workerData.eslint` lints each text as its file and tells whether it ignores each
 *  path, then says it all at once. */
const LINTER = `
const { parentPort, workerData } = require('node:worker_threads');
const { ESLint } = require(workerData.eslint);
const eslint = new ESLint({ cwd: workerData.cwd });
(async () => {
  const lints = [];
  for (const [code, filePath] of workerData.lints) {
    const [result] = await eslint.lintText(code, { filePath });
    lints.push(result.messages.map(({ ruleId, message, line }) => ({ ruleId, message, line })));
  }
  const ignored = [];
  for (const path of workerData.paths) ignored.push(await eslint.isPathIgnored(path));
  const configFile = require('node:url').pathToFileURL(require('node:path').join(workerData.cwd, 'eslint.config.js'));
  const { default: config } = await import(configFile.href);
  const blocks = config.map((block) => ({
    keys: Object.keys(block),
    files: block.files ?? null,
    ignores: block.ignores ?? null,
    rules: Object.fromEntries(Object.entries(block.rules ?? {}).filter(([rule]) => workerData.limits.includes(rule))),
  }));
  parentPort.postMessage({ lints, ignored, blocks });
})();
`;

/**
 * Lints `lints` and asks about `paths` with the hub's ESLint (or `eslint`) in a thread of its own (`inThread`), as
 * `pnpm lint` runs it in a process of its own. Its first lint loads its parsers and plugins from the disk, and that
 * load holds the thread it runs in: a second at rest, and for as long as a loaded machine makes it (101 s measured),
 * which no clock in seconds tells from one that never ends, and Vitest fails a run whose worker it held past a minute
 * (hub#1315). A lint left waiting on nothing that could end it fails at once, saying so.
 */
function lintInThread(lints: readonly Lint[], paths: readonly string[], eslint = nodeRequire.resolve('eslint')): Promise<Found> {
  return inThread<Found>(LINTER, { eslint, cwd: HUB_DIR, lints, paths, limits: [...FUNCTION_LIMITS, BLOCKS] });
}

const RESTRICTED = 'no-restricted-globals';
const FUNCTION_LIMITS = ['complexity', 'max-depth', 'max-params', 'max-lines-per-function'];
const BLOCKS = 'vue/max-lines-per-block';
const NETWORK = ['fetch', 'EventSource', 'WebSocket', 'XMLHttpRequest'];
const APP_PAGE = 'apps/demo/frontend/pages/ItemListPage.ts';
const ENTRY = 'frontend/main.ts';
const VUE_PAGE = 'apps/demo/frontend/pages/ItemListPage.vue';
const PROBE = 'apps/demo/frontend/pages/Probe.vue';
const uses = (name: string) => `export const x = ${name};\n`;
const SCRIPT_SETUP = `<script setup lang="ts">\nconst items = fetch('/api/demo/items');\n</script>\n<template><div>{{ items }}</div></template>\n`;
const slottedIn = (tag: string) => `<template><ion-button><${tag} slot="start" /></ion-button></template>\n`;
const BOUND_CLASS = 'vue/no-restricted-v-bind';
const modalWith = (attributes: string, tag = 'ion-modal') =>
  `<script setup lang="ts">\ndefineProps<{ wide: boolean }>();\n</script>\n<template><${tag} ${attributes}><p :class="{ wide }" /></${tag}></template>\n`;
const BOUND_MODALS = ['ion-modal', 'IonModal'].map((tag) => modalWith(':class="{ wide }"', tag));
const FIXED_MODAL = modalWith('class="sheet" :data-wide="wide"');
const APP_TEST = 'apps/demo/frontend/pages/ItemListPage.test.ts';
const E2E_HELPER = 'tests/e2e/probe.ts';
const CUT_TIME = 'no-restricted-syntax';
/** A stored time cut by hand to its `HH:MM` with `method`, and two cuts that are no time. */
const cuts = (method: string) => `export const shown = (time: string) => time.${method}(0, 5);\n`;
const OTHER_CUTS = 'export const day = (at: string) => at.slice(0, 10);\nexport const rest = (word: string) => word.slice(5);\n';
const CUT_IN_TEMPLATE = `<script setup lang="ts">\ndefineProps<{ time: string }>();\n</script>\n<template><span>{{ time.slice(0, 5) }}</span></template>\n`;
const CUT_IN_SETUP = `<script setup lang="ts">\nconst props = defineProps<{ time: string }>();\nconst shown = props.time.slice(0, 5);\n</script>\n<template><span>{{ shown }}</span></template>\n`;
/** A time painted with its hour cycle forced (`hourCycle: 'h23'`, `hour12: false`): «17:30» in English too. */
const forces = (option: string) =>
  `export const at = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', ${option} });\n`;
const FORCED_IN_SETUP = `<script setup lang="ts">\nconst shown = new Date().toLocaleTimeString('en', { hour12: false });\n</script>\n<template><span>{{ shown }}</span></template>\n`;
const FORCED_IN_TEMPLATE = `<script setup lang="ts">\ndefineProps<{ at: Date }>();\n</script>\n<template><span>{{ at.toLocaleTimeString('en', { hourCycle: 'h23' }) }}</span></template>\n`;
/** A page with one field that asks for a box, with the attributes given. */
const boxed = (tag: string, attributes = '') => `<template><${tag} fill="outline" ${attributes}/></template>\n`;
const FIELDS = ['ion-input', 'ion-select', 'ion-textarea', 'IonInput'];
/** The one module that reads the business's wall clock as data, in 24 hours on purpose. */
const WALL_CLOCK = 'base/frontend/lib/zone.ts';
/** A function with `branches` ifs: its complexity is `branches` + 1. */
const branchy = (branches: number) =>
  `export function f(v: number): number {\n${Array.from({ length: branches }, (_, i) => `  if (v === ${i}) v += 1;\n`).join('')}  return v;\n}\n`;
/** Ifs nested `depth` deep. */
const nested = (depth: number) =>
  `export function f(v: number): number {\n${'  if (v) {\n'.repeat(depth)}  v += 1;\n${'  }\n'.repeat(depth)}  return v;\n}\n`;
const taking = (count: number) =>
  `export function f(${Array.from({ length: count }, (_, i) => `a${i}: number`).join(', ')}): number {\n  return a0;\n}\n`;
/** A function of `lines` lines, braces included, with a blank line and a comment that do not count. */
const long = (lines: number) =>
  `export function f(): number {\n  let v = 0;\n\n  // a comment\n${'  v += 1;\n'.repeat(lines - 4)}  return v;\n}\n`;

/** `count` lines of `text`, every other one blank: a blank line counts like any other. */
const lines = (count: number, text: (n: number) => string) =>
  Array.from({ length: count }, (_, n) => (n % 2 ? '' : text(n))).join('\n');
/** A Vue page whose blocks hold the given number of lines between their opening and closing tags. */
const vuePage = (template: number, script: number, style: number) =>
  [
    `<template>\n${lines(template, (n) => `  <p>${n}</p>`)}\n</template>`,
    `<script setup lang="ts">\n${lines(script, (n) => `const line${n} = ${n};`)}\n</script>`,
    `<style scoped>\n${lines(style, (n) => `.line${n} { order: ${n}; }`)}\n</style>`,
    '',
  ].join('\n');
/** Addresses of Apps written by hand, in a script and in a template, which do not say which tab they open. */
const APPS_ADDRESSES = ["'/apps'", "'/apps#all'"].map((address) => `export const to = ${address};\n`);
const APPS_IN_TEMPLATE = [
  '<template><router-link to="/apps">Apps</router-link></template>\n',
  `<script setup lang="ts">\ndefineProps<{ on: boolean }>();\n</script>\n<template><router-link :to="on ? '/printing' : '/apps'">Apps</router-link></template>\n`,
];
const OTHER_ADDRESS = "export const to = '/approvals';\n";
/** The module that names Apps' tabs, and the route that defines the screen. */
const APPS_NAMES = ['base/frontend/lib/apps.ts', 'base/frontend/routes.ts'];
const AT_CAPS = vuePage(250, 300, 150);
const PAST_CAPS = vuePage(251, 301, 151);

/** Every lint these tests read. */
const LINTS: readonly Lint[] = [
  ...NETWORK.flatMap((name): Lint[] => [
    [uses(name), APP_PAGE],
    [uses(name), ENTRY],
  ]),
  [SCRIPT_SETUP, VUE_PAGE],
  ...['slice', 'substring', 'substr'].flatMap((method): Lint[] => [
    [cuts(method), APP_PAGE],
    [cuts(method), ENTRY],
    [cuts(method), APP_TEST],
  ]),
  [OTHER_CUTS, APP_PAGE],
  [CUT_IN_SETUP, VUE_PAGE],
  [CUT_IN_TEMPLATE, VUE_PAGE],
  ...["hourCycle: 'h23'", 'hour12: false'].flatMap((option): Lint[] => [
    [forces(option), APP_PAGE],
    [forces(option), ENTRY],
    [forces(option), APP_TEST],
    [forces(option), WALL_CLOCK],
  ]),
  [FORCED_IN_SETUP, VUE_PAGE],
  [FORCED_IN_TEMPLATE, VUE_PAGE],
  [cuts('slice'), WALL_CLOCK],
  ...['ion-icon', 'HubIcon', 'ok-icon'].map((tag): Lint => [slottedIn(tag), PROBE]),
  ...BOUND_MODALS.map((code): Lint => [code, PROBE]),
  [FIXED_MODAL, PROBE],
  ...[...FIELDS, 'ion-button'].map((tag): Lint => [boxed(tag), PROBE]),
  ...FIELDS.map((tag): Lint => [boxed(tag, 'mode="md" '), PROBE]),
  ...APPS_ADDRESSES.flatMap((code): Lint[] => [[code, APP_PAGE], [code, APP_TEST], ...APPS_NAMES.map((file): Lint => [code, file])]),
  ...APPS_IN_TEMPLATE.map((code): Lint => [code, PROBE]),
  [OTHER_ADDRESS, APP_PAGE],
  [AT_CAPS, PROBE],
  [PAST_CAPS, PROBE],
  ...[branchy(14), branchy(15), nested(4), nested(5), taking(3), taking(4), long(50), long(51)].flatMap((code): Lint[] => [
    [code, APP_PAGE],
    [code, APP_TEST],
    [code, E2E_HELPER],
  ]),
];
/** What ESLint must ignore: the builds' and collectstatic's output, every .venv (uv) of the repo, which carry the admin's
 *  JavaScript and the report runner's plotting library, packages/ui and packages/live, linted in their own repos,
 *  and the shell scripts' tests. */
const IGNORED = [
  'frontend/dist/assets/main-abc.js',
  'frontend/definitions/demo.d.ts',
  '.github/scripts/test-shard.test.sh',
  'staticfiles/admin/js/core.js',
  '.venv/lib/python3.14/site-packages/django/contrib/admin/static/admin/js/core.js',
  'reports_runner/.venv/lib/python3.14/site-packages/matplotlib/backends/web_backend/js/mpl.js',
  'packages/ui/src/sdk/client.ts',
];

describe('eslint config', () => {
  let found: Found;

  // ESLint's own load, in its thread, for as long as the machine takes (see lintInThread).
  beforeAll(async () => {
    found = await lintInThread(LINTS, IGNORED);
  }, NO_CLOCK);

  /** What ESLint said under `rule` of `code` linted as `filePath`, one of `LINTS`. */
  function reports(code: string, filePath: string, rule: string): Found['lints'][number] {
    const index = LINTS.findIndex(([text, file]) => text === code && file === filePath);
    if (index < 0) throw new Error(`no lint of that text as ${filePath} in LINTS`);
    return found.lints[index].filter((message) => message.ruleId === rule);
  }

  /** The messages of `rule` in what ESLint said of `code` linted as `filePath`. */
  function said(code: string, filePath: string, rule: string): string[] {
    return reports(code, filePath, rule).map((message) => message.message);
  }

  /** The blocks of a Vue page ESLint finds too long, by the tag of the line it points to. */
  function longBlocks(code: string): string[] {
    const source = code.split('\n');
    return reports(code, PROBE, BLOCKS).map(({ line }) => source[line - 1].replace(/^<(\w+).*$/, '$1'));
  }

  it.each(NETWORK)('forbids %s in an app page and in the entry', (name) => {
    expect(said(uses(name), APP_PAGE, RESTRICTED)).toHaveLength(1);
    expect(said(uses(name), ENTRY, RESTRICTED)).toHaveLength(1);
  });

  it('forbids it in the <script setup> of a .vue page too', () => {
    expect(said(SCRIPT_SETUP, VUE_PAGE, RESTRICTED)).toEqual(["Unexpected use of 'fetch'. Network access goes through the SDK (@erplora/ui/sdk)."]);
  });

  it.each(['slice', 'substring', 'substr'])('forbids cutting a stored time to HH:MM by hand with %s in a screen, never in a test', (method) => {
    const message = said(cuts(method), APP_PAGE, CUT_TIME);
    expect(message).toHaveLength(1);
    expect(message[0]).toContain('formatTimeOfDay');
    expect(said(cuts(method), ENTRY, CUT_TIME)).toHaveLength(1);
    expect(said(cuts(method), APP_TEST, CUT_TIME)).toEqual([]);
  });

  it('catches the cut in the <script setup> of a .vue page and leaves any other cut alone', () => {
    expect(said(CUT_IN_SETUP, VUE_PAGE, CUT_TIME)).toHaveLength(1);
    expect(said(OTHER_CUTS, APP_PAGE, CUT_TIME)).toEqual([]);
  });

  it('catches the cut written in the <template> of a .vue page too', () => {
    const message = said(CUT_IN_TEMPLATE, VUE_PAGE, 'vue/no-restricted-syntax');
    expect(message).toHaveLength(1);
    expect(message[0]).toContain('formatTimeOfDay');
  });

  it.each(["hourCycle: 'h23'", 'hour12: false'])('forbids forcing the hour cycle (%s) in a screen, never in a test', (option) => {
    const message = said(forces(option), APP_PAGE, CUT_TIME);
    expect(message).toHaveLength(1);
    expect(message[0]).toContain('formatTimeOfDay');
    expect(said(forces(option), ENTRY, CUT_TIME)).toHaveLength(1);
    expect(said(forces(option), APP_TEST, CUT_TIME)).toEqual([]);
  });

  it('catches the forced hour cycle in the <script setup> of a .vue page too', () => {
    expect(said(FORCED_IN_SETUP, VUE_PAGE, CUT_TIME)).toHaveLength(1);
  });

  it('catches the forced hour cycle written in the <template> of a .vue page too', () => {
    const message = said(FORCED_IN_TEMPLATE, VUE_PAGE, 'vue/no-restricted-syntax');
    expect(message).toHaveLength(1);
    expect(message[0]).toContain('formatTimeOfDay');
  });

  it('lets only the business wall clock read the time in 24 hours, and still keeps it from cutting a time by hand', () => {
    expect(said(forces("hourCycle: 'h23'"), WALL_CLOCK, CUT_TIME)).toEqual([]);
    expect(said(forces('hour12: false'), WALL_CLOCK, CUT_TIME)).toEqual([]);
    expect(said(cuts('slice'), WALL_CLOCK, CUT_TIME)).toHaveLength(1);
  });

  it("fails a field that asks for a box outside Ionic's md mode, the only one that draws it", () => {
    const boxless = (code: string) => said(code, PROBE, 'vue/no-restricted-syntax');
    for (const tag of FIELDS) {
      expect(boxless(boxed(tag)), tag).toEqual([expect.stringContaining('mode="md"')]);
      expect(boxless(boxed(tag, 'mode="md" ')), tag).toEqual([]);
    }
    expect(boxless(boxed('ion-button'))).toEqual([]);
  });

  it('makes a link to Apps choose its tab by name: an app that is off is only in «Add apps»', () => {
    for (const code of APPS_ADDRESSES) {
      expect(said(code, APP_PAGE, 'no-restricted-syntax'), code).toEqual([expect.stringContaining('ADD_APPS')]);
      expect(said(code, APP_TEST, 'no-restricted-syntax'), code).toEqual([]);
      for (const file of APPS_NAMES) expect(said(code, file, 'no-restricted-syntax'), file).toEqual([]);
    }
    for (const code of APPS_IN_TEMPLATE) {
      expect(said(code, PROBE, 'vue/no-restricted-syntax'), code).toEqual([expect.stringContaining('ADD_APPS')]);
    }
    expect(said(OTHER_ADDRESS, APP_PAGE, 'no-restricted-syntax')).toEqual([]);
  });

  it('takes slot="…" on ion-* and on HubIcon as the Web Components slot, not on a leftover ok-*', () => {
    const slotted = (tag: string) => said(slottedIn(tag), PROBE, 'vue/no-deprecated-slot-attribute').length;
    expect(slotted('ion-icon')).toBe(0);
    expect(slotted('HubIcon')).toBe(0);
    expect(slotted('ok-icon')).toBe(1); // OutfitKit is gone: no exception left for it
  });

  it('forbids a bound class on an ion-modal, which takes away the classes Ionic keeps on it; a fixed one passes', () => {
    for (const code of BOUND_MODALS) {
      const message = said(code, PROBE, BOUND_CLASS);
      expect(message, code).toHaveLength(1);
      expect(message[0]).toContain('overlay-hidden');
    }
    expect(said(FIXED_MODAL, PROBE, BOUND_CLASS)).toEqual([]);
  });

  it('caps the complexity of a function at 15, in tests too', () => {
    for (const file of [APP_PAGE, APP_TEST, E2E_HELPER]) {
      expect(said(branchy(14), file, 'complexity')).toEqual([]);
      expect(said(branchy(15), file, 'complexity')).toHaveLength(1);
    }
  });

  it('caps the nesting of blocks at 4, in tests too', () => {
    for (const file of [APP_PAGE, APP_TEST, E2E_HELPER]) {
      expect(said(nested(4), file, 'max-depth')).toEqual([]);
      expect(said(nested(5), file, 'max-depth')).toHaveLength(1);
    }
  });

  it('caps a function at 3 parameters and 50 lines, not counting blanks and comments, outside tests', () => {
    expect(said(taking(3), APP_PAGE, 'max-params')).toEqual([]);
    expect(said(taking(4), APP_PAGE, 'max-params')).toHaveLength(1);
    expect(said(long(50), APP_PAGE, 'max-lines-per-function')).toEqual([]);
    expect(said(long(51), APP_PAGE, 'max-lines-per-function')).toHaveLength(1);
  });

  it('leaves the parameters and the length of a function free in tests, where each describe is one', () => {
    for (const file of [APP_TEST, E2E_HELPER]) {
      expect(said(taking(4), file, 'max-params')).toEqual([]);
      expect(said(long(51), file, 'max-lines-per-function')).toEqual([]);
    }
  });

  it('caps each block of a Vue page, blank lines included: template 250, script 300 and style 150', () => {
    expect(longBlocks(AT_CAPS)).toEqual([]);
    expect(longBlocks(PAST_CAPS)).toEqual(['template', 'script', 'style']);
  });

  it('keeps the suppressions of what already broke a limit, and fails on one no longer needed', () => {
    const { scripts } = JSON.parse(readFileSync(join(HUB_DIR, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(existsSync(join(HUB_DIR, 'eslint-suppressions.json'))).toBe(true);
    expect(scripts.lint).toBe('eslint .');
  });

  it('sets the function limits for every file and the block caps for every Vue page once, loosens two only in tests and ignores nothing else', () => {
    const globalIgnores = found.blocks.filter(({ keys }) => keys.length === 1 && keys[0] === 'ignores');
    expect(globalIgnores.map(({ ignores }) => ignores)).toEqual([
      ['frontend/dist/**', 'frontend/definitions/**', 'staticfiles/**', 'node_modules/**', 'coverage/**', '**/.venv/**', 'packages/**'],
    ]);
    expect(found.blocks.filter(({ rules }) => Object.keys(rules).length > 0)).toEqual([
      {
        keys: ['rules'],
        files: null,
        ignores: null,
        rules: {
          complexity: ['error', 15],
          'max-depth': ['error', 4],
          'max-params': ['error', 3],
          'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
        },
      },
      {
        keys: ['files', 'rules'],
        files: ['**/*.vue'],
        ignores: null,
        rules: { [BLOCKS]: ['error', { template: 250, script: 300, style: 150 }] },
      },
      {
        keys: ['files', 'rules'],
        files: ['**/tests/**', '**/e2e/**', '**/*.{test,spec}.{ts,tsx,js,mjs,cjs,vue}'],
        ignores: null,
        rules: { 'max-params': 'off', 'max-lines-per-function': 'off' },
      },
    ]);
  });

  it('lints in a thread of its own: this worker never loads ESLint', () => {
    const loaded = Object.keys(nodeRequire.cache).filter((file) => file.includes(join('node_modules', 'eslint', 'lib')));
    expect(loaded).toEqual([]);
  });

  it('ignores the build and collectstatic output, every virtualenv of the repo, the live and ui submodules and the shell scripts', () => {
    expect(IGNORED.filter((_path, index) => !found.ignored[index])).toEqual([]);
  });
});

describe('lintInThread', () => {
  const dir = mkdtempSync(join(tmpdir(), 'eslint-thread-'));

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** A stand-in for ESLint in the thread, whose `lintText` does `body`. */
  function eslintThat(name: string, body: string): string {
    const file = join(dir, `${name}.cjs`);
    writeFileSync(file, `exports.ESLint = class { lintText() { ${body} } isPathIgnored() { return Promise.resolve(false); } };\n`);
    return file;
  }

  it('fails at once, saying so, when its lint is left waiting on nothing that could end it', async () => {
    const waits = eslintThat('waits', 'return new Promise(() => {});');
    await expect(lintInThread([['', APP_PAGE]], [], waits)).rejects.toThrow('without saying what it found');
  });

  it('fails with what ESLint threw', async () => {
    const throws = eslintThat('throws', "return Promise.reject(new Error('no parser for it'));");
    await expect(lintInThread([['', APP_PAGE]], [], throws)).rejects.toThrow('no parser for it');
  });
});
