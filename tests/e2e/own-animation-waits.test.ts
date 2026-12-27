// @vitest-environment node
// flow: e2e-capture — the e2e harness's one wait for «nothing moves»
// Every wait for «nothing moves» in the e2e goes through the waits of still.ts (`settled`, `untilStill`) and their one
// detector, `movingInPage` (detectors.ts), which asks every open shadow root too. `document.getAnimations()` leaves
// shadow roots out, and Ionic animates its dialogs and popovers there: a spec that asks for animations itself lets a dialog still
// entering pass for still. The per-app guardrails (`<app>-wait.test.ts`)
// keep the copies out of their own app's files; this one keeps them out of every file of the e2e, as a ratchet:
// `own-animation-waits.json` holds, for each file that still asks for animations itself, how many times; a file can only
// lose them (and then its count goes down, or its line away), never gain them, and a new file has none.
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import ts from 'typescript';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { NO_CLOCK } from '../../vitest.load';
import { readTexts } from '../../vitest.offload';

import { E2E_DIR, e2eFiles } from './e2e-sources';

// The real reads, watched: the e2e's files are read (and parsed) once per run (see the warm-up).
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  return { ...fs, readFileSync: vi.fn(fs.readFileSync) };
});
vi.mock('node:fs/promises', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs/promises')>();
  return { ...fs, readFile: vi.fn(fs.readFile) };
});

/** How many files this guardrail has read so far. */
const filesRead = () => vi.mocked(readFileSync).mock.calls.length + vi.mocked(readFile).mock.calls.length;

/**
 * The files that ask for animations on purpose, and how many times: the detector itself (`movingInPage`), the spec that
 * measures it from outside, every root once `settled()` returned (`settled.spec.ts`), and the toasts' helper that reads a
 * toast's own entrance for that spec and `helpers-capture.spec.ts` (`toast-helpers.ts`). They read; they never wait.
 */
const ALLOWED: Record<string, number> = { 'detectors.ts': 1, 'settled.spec.ts': 1, 'toast-helpers.ts': 1 };

/** What is left of the specs' own waits, by file: it only goes down. */
const RATCHET = JSON.parse(readFileSync(join(E2E_DIR, 'own-animation-waits.json'), 'utf8')) as Record<string, number>;

const NAME = 'getAnimations';

const WAIT_WITH_THE_DETECTOR =
  'wait with settled(page) or untilStill(page) of still.ts, which also sees the shadow roots, instead of asking for ' +
  'getAnimations() yourself (and never raise a count in own-animation-waits.json)';

const LOWER_THE_RATCHET =
  'a file that lost getAnimations() reads lowers its count in own-animation-waits.json, or drops its line at 0 ' +
  '(detectors.ts, settled.spec.ts and toast-helpers.ts: their number in ALLOWED of own-animation-waits.test.ts)';

/**
 * How many times `source` reaches for `getAnimations` in its code, comments left out: a call
 * (`document.getAnimations()`, `root?.getAnimations ()`), a reference kept under another name
 * (`const read = document.getAnimations`, `const { getAnimations } = document`) and the name in a string or a template
 * (`document['getAnimations']()`, `page.evaluate('document.getAnimations()')`), escapes decoded.
 */
function animationReads(source: string, fileName = 'spec.ts'): number {
  let reads = 0;
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) {
      if (node.text === NAME) reads += 1;
    } else if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      reads += node.text.split(NAME).length - 1;
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true));
  return reads;
}

/**
 * Whether the guardrail reads `name` (a path under tests/e2e/): the specs and their helpers at any depth (`.ts` and
 * `.js`), outside dot folders (the screenshots of `.artifacts/`) and node_modules, without Vitest's own tests (the
 * `*.test.ts` of this folder, the ones Vitest runs, which name the call to forbid it).
 */
function scanned(name: string): boolean {
  const parts = name.split(/[\\/]/);
  if (!/\.[cm]?[jt]s$/.test(name) || (parts.length === 1 && name.endsWith('.test.ts'))) return false;
  return !parts.some((part) => part.startsWith('.') || part === 'node_modules');
}

/** Each folder's scan (see `readsByFile`), made once per run. */
const scans = new Map<string, Promise<Record<string, number>>>();

/**
 * Each file under `dir` (the e2e's folder) that reaches for `getAnimations`, and how many times: its files read at
 * once and each parsed once per run. With the machine loaded a file's first open waits on its own, and reading and
 * parsing every file of the e2e again in each test outlasts Vitest's 5 s beside `pnpm test`.
 */
function readsByFile(dir = E2E_DIR): Promise<Record<string, number>> {
  let scan = scans.get(dir);
  if (!scan) scans.set(dir, (scan = scanFolder(dir)));
  return scan;
}

async function scanFolder(dir: string): Promise<Record<string, number>> {
  const names = e2eFiles('**/*.{ts,js,mts,mjs,cts,cjs}', dir).filter(scanned);
  const sources = await readTexts(names.map((name) => join(dir, name)));
  const found: Record<string, number> = {};
  names.forEach((name, index) => {
    const reads = animationReads(sources[index], name);
    if (reads > 0) found[name.split(/[\\/]/).join('/')] = reads;
  });
  return found;
}

const allowed = (name: string): number => ALLOWED[name] ?? RATCHET[name] ?? 0;

/** The files of `found` that ask for animations more times than they may: their number in `ALLOWED`, else the ratchet's, else none. */
function overTheRatchet(found: Record<string, number>): string[] {
  return Object.entries(found)
    .filter(([name, reads]) => reads > allowed(name))
    .map(([name, reads]) => `${name}: ${reads} getAnimations reads, ${allowed(name)} allowed`);
}

/** The files of `ALLOWED` and the ratchet that `found` shows asking for animations fewer times than their number. */
function staleInTheRatchet(found: Record<string, number>): string[] {
  return Object.keys({ ...ALLOWED, ...RATCHET })
    .filter((name) => (found[name] ?? 0) < allowed(name))
    .map((name) => `${name}: ${found[name] ?? 0} getAnimations reads, the ratchet says ${allowed(name)}`);
}

describe('the e2e waits for «nothing moves» with the one detector of detectors.ts', () => {
  // The e2e's folder, scanned once here without a clock (hub#1292): a read of a file of the repo ends, as late as the
  // machine makes it, which no clock in seconds tells from one that never does; what could still not end, a wait
  // nobody settles, only the end of the run's job cuts. Each test keeps Vitest's own budget for its own work.
  beforeAll(async () => {
    await readsByFile();
  }, NO_CLOCK);

  it('reads and parses each file of the e2e once per run: the tests take the warm-up’s scan', async () => {
    const before = filesRead();
    await readsByFile();
    expect(filesRead() - before).toBe(0);
  });

  it('reads a folder’s files at once: each asked for before the first comes back, none by a read of its own', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'own-animation-waits-'));
    try {
      writeFileSync(join(dir, 'zz-one.spec.ts'), 'document.getAnimations();\n');
      writeFileSync(join(dir, 'zz-two.spec.ts'), 'export {};\n');
      const [together, alone] = [vi.mocked(readFile).mock.calls.length, vi.mocked(readFileSync).mock.calls.length];

      const scan = readsByFile(dir);
      const asked = [vi.mocked(readFile).mock.calls.length - together, vi.mocked(readFileSync).mock.calls.length - alone];

      expect(await scan).toEqual({ 'zz-one.spec.ts': 1 });
      expect(asked).toEqual([2, 0]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // whatsapp-graph.test.ts makes and deletes folders in `.artifacts/` while this file runs: a walk that enters there
  // falls when one goes between being seen and being listed. A folder nobody may list fails that walk every time.
  it('never enters `.artifacts/`, where another test may be deleting what the walk has just seen', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'own-animation-waits-'));
    const closed = join(dir, '.artifacts', 'meta-graph-1');
    try {
      mkdirSync(closed, { recursive: true });
      writeFileSync(join(dir, 'zz-one.spec.ts'), 'document.getAnimations();\n');
      chmodSync(closed, 0o000);
      expect(await readsByFile(dir)).toEqual({ 'zz-one.spec.ts': 1 });
    } finally {
      chmodSync(closed, 0o700);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('no file asks for animations more times than the ratchet lists: a new wait is settled(page) or untilStill(page)', async () => {
    expect(overTheRatchet(await readsByFile()), WAIT_WITH_THE_DETECTOR).toEqual([]);
  });

  it('the ratchet only goes down: a file that asks for animations fewer times lowers its count in own-animation-waits.json', async () => {
    expect(staleInTheRatchet(await readsByFile()), LOWER_THE_RATCHET).toEqual([]);
  });

  it('the ratchet lists only files with own waits left, none of the allowed ones, in order', () => {
    const names = Object.keys(RATCHET);
    expect(Object.entries(RATCHET).filter(([, reads]) => !(Number.isInteger(reads) && reads > 0))).toEqual([]);
    expect(names.filter((name) => name in ALLOWED)).toEqual([]);
    expect(names).toEqual([...names].sort());
  });

  it('a new file has none, at any depth, a listed one not one more, and one that lost a read lowers its number', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'own-animation-waits-'));
    try {
      mkdirSync(join(dir, 'lib'));
      mkdirSync(join(dir, '.artifacts'));
      writeFileSync(join(dir, 'zz-new.spec.ts'), 'await page.waitForFunction(() => document.getAnimations().length === 0);\n');
      writeFileSync(join(dir, 'lib', 'wait.ts'), "export const moving = (page) => page.evaluate('document.getAnimations().length');\n");
      writeFileSync(join(dir, 'detectors.ts'), 'const moving = document.getAnimations();\nconst more = root.getAnimations();\n');
      writeFileSync(join(dir, '.artifacts', 'report.js'), 'document.getAnimations();\n');
      writeFileSync(join(dir, 'zz-wait.test.ts'), 'document.getAnimations();\n');
      expect(overTheRatchet(await readsByFile(dir)).sort()).toEqual([
        'detectors.ts: 2 getAnimations reads, 1 allowed',
        'lib/wait.ts: 1 getAnimations reads, 0 allowed',
        'zz-new.spec.ts: 1 getAnimations reads, 0 allowed',
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    expect(staleInTheRatchet({ ...ALLOWED, ...RATCHET, 'settled.spec.ts': 0 })).toEqual([
      'settled.spec.ts: 0 getAnimations reads, the ratchet says 1',
    ]);
  });

  it('the count reads every way of reaching getAnimations in code, and comments and the detector’s helpers as none', () => {
    const blind = "  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));";
    expect(animationReads(blind)).toBe(1);
    expect(animationReads('const knob = toggle.shadowRoot?.getAnimations().length;')).toBe(1);
    expect(animationReads('const moving = document.getAnimations ();')).toBe(1);
    expect(animationReads('const read = document.getAnimations;\nread.call(document);')).toBe(1);
    expect(animationReads('const { getAnimations } = document;')).toBe(1);
    expect(animationReads("const moving = document['getAnimations']();")).toBe(1);
    expect(animationReads('const moving = document[`getAnimations`]();')).toBe(1);
    expect(animationReads("await page.evaluate('document.getAnimations().length');")).toBe(1);
    expect(animationReads('await page.evaluate(`${root}.getAnimations().length`);')).toBe(1);
    expect(animationReads('const moving = Element.prototype.getAnimations.call(label);')).toBe(1);
    expect(animationReads("const moving = document.getAnim\\u0061tions();")).toBe(1);
    expect(animationReads("const moving = document['getAnim\\x61tions']();")).toBe(1);
    expect(animationReads("await page.goto('http://a.localhost/'); const moving = document.getAnimations();")).toBe(1);
    expect(animationReads('const moving = document.getAnimations(), more = root.getAnimations();', 'helpers.js')).toBe(2);
    expect(animationReads('// document.getAnimations() leaves shadow roots out\n/** getAnimations() */\nawait settled(page);')).toBe(0);
    expect(animationReads('await untilStill(page);\nconst moving = await movingInPage(page);')).toBe(0);
  });

  it('it reads every spec and helper, at any depth, but Vitest’s own tests and what is not code', () => {
    const files = ['sale-pos.spec.ts', 'sale-helpers.ts', 'lib/wait.ts', 'lib/wait.test.ts', 'helpers.mjs', 'lib/wait.cjs'];
    expect(files.filter(scanned)).toEqual(files);
    const skipped = ['own-animation-waits.test.ts', 'sale-wait.test.ts', 'README.md', 'raw-screenshots.json', '.artifacts/report/index.js', 'node_modules/pkg/index.js'];
    expect(skipped.filter(scanned)).toEqual([]);
  });
});
