// @vitest-environment node
// The probe files of layer 2 of the assistant's QA, the one with the real model: how a QA agent's file is read and
// joined, which catalogues `manage.py export_assistant_catalog` must export for them, and the schema and corpus of
// qa/probes/. The spec (qa/assistant-probes.spec.ts) only runs with QA_REAL_PROVIDER=1, never in CI.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  catalogsNeeded,
  DECISIONS,
  EXPECTS,
  LANGUAGES,
  loadedProbes,
  parseProbeFile,
  type Probe,
  ROLES,
} from './assistant-probes';
import { probe } from './assistant-probes-fixtures';
import { describedFlows } from './workbook-flows';

const HERE = fileURLToPath(new URL('.', import.meta.url));

const file = (...probes: object[]) => JSON.stringify({ probes });

describe('parseProbeFile', () => {
  it('reads the probes of a file, with their optional decision and notes', () => {
    const card = probe({ id: 'owner.es.customer.customer.create', app: 'customer', tool: 'customer.customer.create', expect: 'card', decide: 'confirm', notes: 'seeded' });
    expect(parseProbeFile(file(probe(), card), 'a.json')).toEqual([probe(), card]);
  });

  it('accepts an empty phrase (a skeleton still to fill): the run says so per probe', () => {
    expect(parseProbeFile(file(probe({ phrase: '' })), 'a.json')[0].phrase).toBe('');
  });

  it('refuses what is not a probe file, naming the file and the probe', () => {
    expect(() => parseProbeFile('[]', 'a.json')).toThrow(/a\.json: .*"probes"/);
    expect(() => parseProbeFile('{', 'a.json')).toThrow(/a\.json: not JSON/);
    expect(() => parseProbeFile(file({ ...probe(), role: 'boss' }), 'a.json')).toThrow(/a\.json, probe 1 .*role.*boss/);
    expect(() => parseProbeFile(file({ ...probe(), language: 'fr' }), 'a.json')).toThrow(/language/);
    expect(() => parseProbeFile(file({ ...probe(), expect: 'maybe' }), 'a.json')).toThrow(/expect/);
    expect(() => parseProbeFile(file({ ...probe(), id: 'Bad Id' }), 'a.json')).toThrow(/id/);
    const noPhrase: Partial<Probe> = probe();
    delete noPhrase.phrase;
    expect(() => parseProbeFile(file(noPhrase), 'a.json')).toThrow(/phrase/);
    expect(() => parseProbeFile(file({ ...probe(), extra: 1 }), 'a.json')).toThrow(/extra/);
  });

  it('takes lookups (reads allowed before the tool) only on a read, as a list of tool names', () => {
    const lookups = probe({ lookups: ['sale.business_day.get'] });
    expect(parseProbeFile(file(lookups), 'a.json')).toEqual([lookups]);
    expect(() => parseProbeFile(file({ ...probe({ expect: 'card' }), lookups: ['x'] }), 'a.json')).toThrow(/lookups.*read/);
    expect(() => parseProbeFile(file({ ...probe(), lookups: 'sale.business_day.get' }), 'a.json')).toThrow(/lookups/);
    expect(() => parseProbeFile(file({ ...probe(), lookups: [''] }), 'a.json')).toThrow(/lookups/);
  });

  it('takes what the stack would need to answer it, as a text', () => {
    expect(parseProbeFile(file(probe({ needs: 'an automation waiting for an answer' })), 'a.json')[0].needs).toBe('an automation waiting for an answer');
    expect(() => parseProbeFile(file({ ...probe(), needs: '' }), 'a.json')).toThrow(/needs/);
  });

  it('takes a decision only on a card, and only cancel or confirm', () => {
    expect(() => parseProbeFile(file(probe({ decide: 'confirm' })), 'a.json')).toThrow(/decide.*card/);
    expect(() => parseProbeFile(file({ ...probe({ expect: 'card' }), decide: 'yes' }), 'a.json')).toThrow(/decide/);
  });
});

describe('loadedProbes', () => {
  it('joins the files in order and refuses an id used twice, naming both files', () => {
    const other = probe({ id: 'employee.es.sale.sale.list', role: 'employee', tool: 'sale.sale.list' });
    expect(loadedProbes([{ source: 'a.json', text: file(probe()) }, { source: 'b.json', text: file(other) }]).map((p) => p.id)).toEqual([
      probe().id,
      other.id,
    ]);
    expect(() => loadedProbes([{ source: 'a.json', text: file(probe()) }, { source: 'b.json', text: file(probe()) }])).toThrow(
      /owner\.es\.sale\.sale\.today.*a\.json.*b\.json/,
    );
  });
});

describe('catalogsNeeded', () => {
  it('always asks for the owner in both languages: a phrase is checked against the asks of both', () => {
    expect(catalogsNeeded([probe()])).toEqual([
      { role: 'owner', language: 'en' },
      { role: 'owner', language: 'es' },
    ]);
  });

  it('asks for each role and language once, and for the owner of every language (the refused ones are the owner’s)', () => {
    const probes = [probe(), probe({ id: 'x', role: 'employee' }), probe({ id: 'y', role: 'employee', language: 'en' })];
    expect(catalogsNeeded(probes)).toEqual([
      { role: 'employee', language: 'en' },
      { role: 'employee', language: 'es' },
      { role: 'owner', language: 'en' },
      { role: 'owner', language: 'es' },
    ]);
  });
});

function corpus(): Probe[] {
  const dir = join(HERE, 'qa', 'probes');
  const sources = readdirSync(dir).filter((name) => name.endsWith('.json')).sort();
  return loadedProbes(sources.map((name) => ({ source: name, text: readFileSync(join(dir, name), 'utf8') })));
}

describe('the probe files', () => {
  const schema = JSON.parse(readFileSync(join(HERE, 'qa', 'probes.schema.json'), 'utf8')) as {
    properties: { probes: { items: { properties: Record<string, { enum?: string[] }>; required: string[] } } };
  };
  const item = schema.properties.probes.items;

  it('are described by a schema that agrees with the parser', () => {
    expect(item.properties.role.enum).toEqual([...ROLES]);
    expect(item.properties.language.enum).toEqual([...LANGUAGES]);
    expect(item.properties.expect.enum).toEqual([...EXPECTS]);
    expect(item.properties.decide.enum).toEqual([...DECISIONS]);
    expect(item.required).toEqual(['id', 'app', 'tool', 'role', 'language', 'phrase', 'expect']);
    expect(Object.keys(item.properties).sort()).toEqual(['app', 'decide', 'expect', 'id', 'language', 'lookups', 'needs', 'notes', 'phrase', 'role', 'tool']);
  });

  it('of the corpus parse, with every phrase written and each kind of probe present', () => {
    const probes = corpus();
    expect(probes.filter((p) => !p.phrase.trim()).map((p) => p.id)).toEqual([]);
    expect(new Set(probes.map((p) => p.expect))).toEqual(new Set(EXPECTS));
    expect(new Set(probes.map((p) => p.language))).toEqual(new Set(LANGUAGES));
  });

  it('ask about every app of the Hub', () => {
    const apps = readdirSync(join(HERE, '..', '..', 'apps'), { withFileTypes: true }).filter((entry) => existsSync(join(entry.parentPath, entry.name, 'WORKBOOK.md')));
    const asked = new Set(corpus().map((p) => p.app));
    expect(apps.length).toBeGreaterThan(30);
    expect(apps.map((entry) => entry.name).filter((app) => !asked.has(app))).toEqual([]);
  });

  it('cite, when they name a flow, one a WORKBOOK describes', () => {
    const cited = corpus().flatMap((p) => p.notes?.match(/\b[A-Z][A-Z_]*-F\d+\b/g) ?? []);
    expect(cited.length).toBeGreaterThan(0);
    const described = describedFlows();
    expect(cited.filter((flow) => !described.has(flow))).toEqual([]);
  });

  it.each(['chat', 'email_inbox', 'expense', 'online_order', 'redsys', 'reports', 'sales_order', 'tip'])(
    'ask about %s in Spanish first and partly in English, each phrase from a flow of its WORKBOOK',
    (app) => {
      const probes = corpus().filter((p) => p.app === app);
      const english = probes.filter((p) => p.language === 'en');
      expect(english.length).toBeGreaterThan(0);
      expect(probes.length - english.length).toBeGreaterThan(english.length);
      expect(probes.filter((p) => !p.notes?.includes(`${app.toUpperCase()}-F`)).map((p) => p.id)).toEqual([]);
    },
  );
});
