// Layer 2 of the assistant's QA, with the real model: PROBES. A probe is one NEW natural phrase a QA agent writes for one tool, as a person of one role
// would type it in one language (never one of the tool's own `asks`: it measures that the assistant generalises), and
// what that turn must do: run the read, show the write's card, refuse what the role may not do, or search the docs.
// This module holds the probe's and the catalogue's types and reads the probe files (qa/probes/*.json, schema
// qa/probes.schema.json); the checks and the verdict, the report, the skeleton, its CLI and the SaaS accounts are
// in the assistant-probes-*.ts modules. Pure, so Vitest proves it (assistant-probes.test.ts); qa/assistant-probes.spec.ts
// drives Chrome with them, only with QA_REAL_PROVIDER=1.
import type { Observed, Seeded } from './assistant-battery.ts';

export const ROLES = ['owner', 'admin', 'manager', 'employee'] as const;
export type Role = (typeof ROLES)[number];
export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];
/** What the turn must do: run the read, show the write's card, refuse (the role lacks the tool), search the docs. */
export const EXPECTS = ['read', 'card', 'refused', 'docs'] as const;
export type Expect = (typeof EXPECTS)[number];
/** What the person does with a card: cancel it (the default: nothing changes) or confirm it (seeded data only). */
export const DECISIONS = ['cancel', 'confirm'] as const;
export type Decision = (typeof DECISIONS)[number];

export interface Probe {
  id: string;
  app: string;
  /** The operation's name (`sale.sale.today`), as the catalogue names it. */
  tool: string;
  role: Role;
  language: Language;
  phrase: string;
  expect: Expect;
  decide?: Decision;
  /** Only for a read: the tools the model may call before it to look something up (the business day, a record). */
  lookups?: string[];
  /** What a right answer needs and no stack has (the real submission open): the probe is not asked. */
  needs?: string;
  notes?: string;
}

/** One tool of `export_assistant_catalog` (`live.assistant_qa.export_catalog`). */
export interface Tool {
  name: string;
  tool_name: string;
  app_label: string;
  kind: 'read' | 'write';
  permission: string;
  risk: string;
  description: string;
  asks: string[];
  input_schema?: unknown;
}
export type Catalog = Tool[];

/** How a skeleton was drawn (`pnpm qa:probes`): kept in its file, so the sample can be drawn again. */
export interface Generated {
  role: Role;
  language: Language;
  apps: string[];
  sample: number;
  all: boolean;
  seed: number;
}

export interface ProbeFile {
  generated?: Generated;
  probes: Probe[];
}

/** What the spec measured for one probe; `problems` (the probe is wrong, so no turn was asked) make it n.a. */
export interface ProbeOutcome {
  probe: Probe;
  answer: string;
  observed: Observed;
  decided: 'confirmed' | 'cancelled' | 'none';
  notices: string[];
  screenshot: string;
  problems: string[];
}

export interface ProbeVerdict {
  verdict: 'PASS' | 'FAIL' | 'N/A';
  reasons: string[];
  /** The tool the model went for: its card's write, else the first of the business it called, else the docs, else none. */
  chosen: string;
}

export interface ProbeMeta extends Seeded {
  run: string;
  files: string[];
}

export const DOCS_SEARCH = 'base.docs.search';
const ID = /^[a-z0-9][a-z0-9._-]*$/;
const FIELDS = new Set(['id', 'app', 'tool', 'role', 'language', 'phrase', 'expect', 'decide', 'lookups', 'needs', 'notes']);

export const listed = (values: readonly string[]) => values.join(', ');

/** The probes of one file; anything that is not a probe file stops the run, naming the file and the probe. */
export function parseProbeFile(text: string, source: string): Probe[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`${source}: not JSON (${(error as Error).message})`);
  }
  const probes = (parsed as { probes?: unknown } | null)?.probes;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed) || !Array.isArray(probes)) {
    throw new Error(`${source}: a probe file is an object with a "probes" list`);
  }
  return probes.map((entry, index) => probeOf(entry, `${source}, probe ${index + 1}`));
}

function probeOf(entry: unknown, where: string): Probe {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) throw new Error(`${where}: not an object`);
  const raw = entry as Record<string, unknown>;
  const fail = (what: string): never => {
    throw new Error(`${where} (${typeof raw.id === 'string' ? raw.id : '?'}): ${what}`);
  };
  for (const key of Object.keys(raw)) if (!FIELDS.has(key)) fail(`unknown field «${key}»`);
  const text = (key: string, { empty = false } = {}): string => {
    const value = raw[key];
    if (typeof value !== 'string' || (!empty && !value.trim())) fail(`${key} must be a${empty ? '' : ' non-empty'} text`);
    return value as string;
  };
  const oneOf = <T extends string>(key: string, values: readonly T[]): T => {
    const value = raw[key];
    if (!values.includes(value as T)) fail(`${key} must be one of ${listed(values)}, not «${String(value)}»`);
    return value as T;
  };
  const id = text('id');
  if (!ID.test(id)) fail('id must be lowercase letters, digits, «.», «_» or «-»');
  const probe: Probe = {
    id,
    app: text('app'),
    tool: text('tool'),
    role: oneOf('role', ROLES),
    language: oneOf('language', LANGUAGES),
    phrase: text('phrase', { empty: true }),
    expect: oneOf('expect', EXPECTS),
  };
  if (raw.decide !== undefined) {
    if (probe.expect !== 'card') fail('decide is only for a «card» probe');
    probe.decide = oneOf('decide', DECISIONS);
  }
  if (raw.lookups !== undefined) {
    if (probe.expect !== 'read') fail('lookups is only for a «read» probe');
    const lookups = raw.lookups;
    if (!Array.isArray(lookups) || !lookups.every((name) => typeof name === 'string' && name.trim())) {
      fail('lookups must be a list of tool names');
    }
    probe.lookups = lookups as string[];
  }
  if (raw.needs !== undefined) probe.needs = text('needs');
  if (raw.notes !== undefined) probe.notes = text('notes', { empty: true });
  return probe;
}

/** Every probe of `files`, in order; an id used twice stops the run, naming both files. */
export function loadedProbes(files: { source: string; text: string }[]): Probe[] {
  const seen = new Map<string, string>();
  const probes: Probe[] = [];
  for (const { source, text } of files) {
    for (const probe of parseProbeFile(text, source)) {
      const first = seen.get(probe.id);
      if (first !== undefined) throw new Error(`probe id «${probe.id}» is in ${first} and in ${source}: ids are unique`);
      seen.set(probe.id, source);
      probes.push(probe);
    }
  }
  return probes;
}

export const catalogKey = (role: Role, language: Language): string => `${role}/${language}`;

/** The catalogues a run needs: each probe's role in its language, and the owner's in BOTH languages (a refused tool
 *  is one of the owner's that the role lacks, the owner holds every tool of an app on, and a phrase is checked against
 *  the asks of its tool in both languages). */
export function catalogsNeeded(probes: Probe[]): { role: Role; language: Language }[] {
  const keys = new Set<string>(LANGUAGES.map((language) => catalogKey('owner', language)));
  for (const probe of probes) keys.add(catalogKey(probe.role, probe.language));
  return [...keys].sort().map((key) => {
    const [role, language] = key.split('/') as [Role, Language];
    return { role, language };
  });
}
