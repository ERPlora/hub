// @vitest-environment node
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Probe } from './assistant-probes';
import { runCli } from './assistant-probes-cli';
import { EMPLOYEE_ES, OWNER_ES } from './assistant-probes-fixtures';

describe('runCli (pnpm qa:probes)', () => {
  function deps() {
    const exported: string[] = [];
    const written: Record<string, string> = {};
    const said: string[] = [];
    return {
      exported,
      written,
      said,
      deps: {
        exportCatalog: (role: string, language: string, apps: string[]) => {
          exported.push(`${role}/${language}/${apps.join(',')}`);
          return role === 'owner' ? OWNER_ES : EMPLOYEE_ES;
        },
        write: (path: string, text: string) => void (written[path] = text),
        print: (line: string) => void said.push(line),
        fail: (line: string) => void said.push(`ERR ${line}`),
        now: () => 42,
      },
    };
  }

  it('exports the role’s catalogue and the owner’s, writes the skeleton and says what to do next', () => {
    const run = deps();
    expect(runCli(['--role', 'employee', '--language', 'es', '--apps', 'sale,customer', '--sample', '1', '--out', 'x.json'], run.deps)).toBe(0);
    expect(run.exported).toEqual(['employee/es/sale,customer', 'owner/es/sale,customer']);
    const made = JSON.parse(run.written['x.json']) as { probes: Probe[]; generated: { seed: number } };
    expect(made.generated.seed).toBe(42);
    expect(made.probes.length).toBeGreaterThan(0);
    expect(run.said.join('\n')).toMatch(/x\.json: \d+ probes .*write each phrase/);
  });

  it('exports once for the owner and writes under .artifacts by default', () => {
    const run = deps();
    expect(runCli(['--role', 'owner', '--language', 'es', '--all', '--seed', '3'], run.deps)).toBe(0);
    expect(run.exported).toEqual(['owner/es/']);
    expect(Object.keys(run.written)).toEqual([join('tests', 'e2e', '.artifacts', 'qa', 'probes-owner-es-3.json')]);
  });

  it('refuses a wrong call with its usage, and a failed export with its message', () => {
    for (const args of [[], ['--role', 'boss', '--language', 'es'], ['--role', 'owner', '--language', 'fr'], ['--role', 'owner', '--language', 'es', '--sample', '0'], ['--role', 'owner', '--language', 'es', '--seed', '-1'], ['--role', 'owner', '--language', 'es', '--docs', 'x'], ['--role', 'owner', '--language', 'es', '--what'], ['--role', 'owner', '--language']]) {
      const run = deps();
      expect(runCli(args, run.deps), args.join(' ')).toBe(2);
      expect(run.said.join('\n')).toMatch(/ERR .*Usage: pnpm qa:probes/);
    }
    const run = deps();
    run.deps.exportCatalog = () => {
      throw new Error('Unknown app(s): sails.');
    };
    expect(runCli(['--role', 'owner', '--language', 'es', '--apps', 'sails'], run.deps)).toBe(1);
    expect(run.said).toEqual(['ERR qa:probes: Unknown app(s): sails.']);
  });
});
