// `pnpm qa:probes`: exports the catalogues with `manage.py export_assistant_catalog` and writes the skeleton of a
// probe file. runCli is pure, so Vitest proves it (assistant-probes-cli.test.ts); the spec exports its catalogues here too.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { type Catalog, type Expect, type Language, LANGUAGES, listed, type Role, ROLES } from './assistant-probes.ts';
import { skeleton } from './assistant-probes-skeleton.ts';

const USAGE =
  'Usage: pnpm qa:probes --role <owner|admin|manager|employee> --language <en|es> [--apps a,b] [--sample N | --all] ' +
  '[--seed N] [--docs N] [--out file.json]';

export interface CliDeps {
  /** `manage.py export_assistant_catalog` of the role in the language (every app, or `apps`). */
  exportCatalog: (role: Role, language: Language, apps: string[]) => Catalog;
  write: (path: string, text: string) => void;
  print: (line: string) => void;
  fail: (line: string) => void;
  now: () => number;
}

/** `pnpm qa:probes …`: the exit code (0 written, 1 the export failed, 2 a wrong call). */
export function runCli(args: string[], deps: CliDeps): number {
  const values: Record<string, string> = {};
  let all = false;
  const wrong = (what: string) => {
    deps.fail(`qa:probes: ${what}. ${USAGE}`);
    return 2;
  };
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (flag === '--all') {
      all = true;
    } else if (['--role', '--language', '--apps', '--sample', '--seed', '--docs', '--out'].includes(flag) && i + 1 < args.length) {
      values[flag.slice(2)] = args[++i];
    } else {
      return wrong(`unknown argument ${flag}`);
    }
  }
  const role = values.role as Role;
  const language = values.language as Language;
  if (!ROLES.includes(role)) return wrong(`--role must be one of ${listed(ROLES)}`);
  if (!LANGUAGES.includes(language)) return wrong(`--language must be one of ${listed(LANGUAGES)}`);
  const count = (name: string, fallback: number, least: number): number | null => {
    if (values[name] === undefined) return fallback;
    const value = Number(values[name]);
    return Number.isInteger(value) && value >= least ? value : null;
  };
  const sample = count('sample', 2, 1);
  const seed = count('seed', deps.now(), 0);
  const docs = count('docs', 1, 0);
  if (sample === null) return wrong('--sample must be a whole number from 1');
  if (seed === null) return wrong('--seed must be a whole number from 0');
  if (docs === null) return wrong('--docs must be a whole number from 0');
  const apps = (values.apps ?? '').split(',').map((app) => app.trim()).filter(Boolean);
  try {
    const mine = deps.exportCatalog(role, language, apps);
    const owner = role === 'owner' ? mine : deps.exportCatalog('owner', language, apps);
    const made = skeleton(mine, owner, { role, language, sample, all, seed, docs });
    const out = values.out || join('tests', 'e2e', '.artifacts', 'qa', `probes-${role}-${language}-${seed}.json`);
    deps.write(out, `${JSON.stringify(made, null, 2)}\n`);
    const of = (expect: Expect) => made.probes.filter((probe) => probe.expect === expect).length;
    deps.print(
      `qa:probes: ${out}: ${made.probes.length} probes (${of('read')} read, ${of('card')} card, ${of('refused')} refused, ` +
        `${of('docs')} docs) for the ${role} in ${language}, seed ${seed}; write each phrase (empty now) before a run`,
    );
    return 0;
  } catch (error) {
    deps.fail(`qa:probes: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

/** The Hub's checkout: where `manage.py` runs. */
export const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** `manage.py export_assistant_catalog` of `role` in `language` (every app, or `apps`), parsed; its error, else. */
export function exportCatalog(role: Role, language: Language, apps: string[] = [], env: NodeJS.ProcessEnv = process.env): Catalog {
  const args = ['run', 'python', 'manage.py', 'export_assistant_catalog', '--role', role, '--language', language];
  if (apps.length) args.push('--apps', apps.join(','));
  try {
    const out = execFileSync('uv', args, { cwd: HUB_DIR, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
    return JSON.parse(out) as Catalog;
  } catch (error) {
    const failed = error as { stderr?: string; message: string };
    const said = (failed.stderr ?? '').trim().split('\n').at(-1) || failed.message;
    throw new Error(`export_assistant_catalog --role ${role} --language ${language}: ${said}`);
  }
}

// Run as a script (`pnpm qa:probes`), not when a test or the spec imports it.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runCli(process.argv.slice(2), {
    exportCatalog: (role, language, apps) => exportCatalog(role, language, apps),
    write: (path, text) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    },
    print: (line) => console.log(line),
    fail: (line) => console.error(line),
    now: () => Math.floor(Date.now() / 1000),
  });
}
