// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { parseProbeFile } from './assistant-probes';
import { EMPLOYEE_ES, OWNER_ES } from './assistant-probes-fixtures';
import { skeleton } from './assistant-probes-skeleton';

describe('skeleton', () => {
  const options = { role: 'employee' as const, language: 'es' as const, sample: 1, all: false, seed: 7, docs: 1 };

  it('samples tools per app of the role, derives what to expect, adds the refused ones and a docs probe, with empty phrases', () => {
    const made = skeleton(EMPLOYEE_ES, OWNER_ES, options);
    expect(made.generated).toEqual({ role: 'employee', language: 'es', apps: ['base', 'customer', 'sale'], sample: 1, all: false, seed: 7 });
    // The tools every turn is offered (base.docs.search and the like) are never sampled: «docs» probes ask the docs.
    const kinds = made.probes.map((p) => `${p.app} ${['read', 'card'].includes(p.expect) ? 'tool' : p.expect}`);
    expect(kinds).toEqual(['base docs', 'base refused', 'customer tool', 'customer refused', 'sale tool', 'sale refused']);
    for (const p of made.probes) {
      expect(p.phrase).toBe('');
      expect(p.role).toBe('employee');
      expect(p.language).toBe('es');
      expect(p.decide).toBeUndefined();
      expect(p.notes).toBe(OWNER_ES.find((row) => row.name === p.tool)?.description);
      if (p.expect === 'refused') expect(EMPLOYEE_ES.some((row) => row.name === p.tool)).toBe(false);
      else expect(EMPLOYEE_ES.some((row) => row.name === p.tool)).toBe(true);
    }
    expect(new Set(made.probes.map((p) => p.id)).size).toBe(made.probes.length);
    expect(made.probes.find((p) => p.expect === 'docs')).toMatchObject({ id: 'employee.es.base.docs.search', tool: 'base.docs.search' });
  });

  it('is the same for the same seed, and mixes reads and writes when it takes two', () => {
    expect(skeleton(EMPLOYEE_ES, OWNER_ES, options)).toEqual(skeleton(EMPLOYEE_ES, OWNER_ES, options));
    const owner = skeleton(OWNER_ES, OWNER_ES, { ...options, role: 'owner', sample: 2, docs: 0 });
    const sale = owner.probes.filter((p) => p.app === 'sale').map((p) => p.expect).sort();
    expect(sale).toEqual(['card', 'read']);
    expect(owner.probes.some((p) => p.expect === 'refused')).toBe(false);
  });

  it('numbers a second docs probe instead of repeating its id', () => {
    const made = skeleton(EMPLOYEE_ES, OWNER_ES, { ...options, docs: 2 });
    expect(made.probes.filter((p) => p.expect === 'docs').map((p) => p.id)).toEqual(['employee.es.base.docs.search', 'employee.es.base.docs.search-2']);
  });

  it('takes every tool with --all', () => {
    const all = skeleton(EMPLOYEE_ES, OWNER_ES, { ...options, all: true });
    expect(all.probes.map((p) => p.tool).sort()).toEqual(OWNER_ES.map((row) => row.name).sort());
  });

  it('gives each probe a file the spec reads', () => {
    const made = skeleton(EMPLOYEE_ES, OWNER_ES, options);
    expect(parseProbeFile(JSON.stringify(made), 'skeleton.json')).toEqual(made.probes);
  });
});
