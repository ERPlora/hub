// The skeleton generator (`pnpm qa:probes`): a probe file to fill, drawn from the catalogues with a seed. Pure, so
// Vitest proves it (assistant-probes-skeleton.test.ts).
import { ALWAYS } from './assistant-battery.ts';
import {
  type Catalog,
  DOCS_SEARCH,
  type Expect,
  type Generated,
  type Language,
  type Probe,
  type ProbeFile,
  type Role,
  type Tool,
} from './assistant-probes.ts';

/** A small seeded generator (mulberry32): the same seed draws the same sample. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: T[], next: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** `count` of `tools`, reads and writes taken in turn (which first, by the draw), so a sample of two has one of each. */
function mixed(tools: Tool[], count: number, next: () => number): Tool[] {
  const byName = (a: Tool, b: Tool) => a.name.localeCompare(b.name);
  const piles = [
    shuffled(tools.filter((row) => row.kind === 'read').sort(byName), next),
    shuffled(tools.filter((row) => row.kind === 'write').sort(byName), next),
  ];
  if (next() < 0.5) piles.reverse();
  const out: Tool[] = [];
  for (let turn = 0; out.length < count && (piles[0].length || piles[1].length); turn++) {
    const pile = piles[turn % 2].length ? piles[turn % 2] : piles[(turn + 1) % 2];
    out.push(pile.shift() as Tool);
  }
  return out;
}

export interface SkeletonOptions {
  role: Role;
  language: Language;
  /** Tools per app (each of the role's, and as many it lacks), unless `all`. */
  sample: number;
  all: boolean;
  seed: number;
  /** How many «docs» probes. */
  docs: number;
}

const ORDER: Record<Expect, number> = { docs: 0, read: 1, card: 2, refused: 3 };

/**
 * A probe file to fill: per app of the catalogues, `sample` tools of the role (reads and writes mixed; `all`: every
 * one) and as many of the owner's the role lacks (expected refused), plus `docs` probes of the documentation, each
 * with its phrase EMPTY for the QA agent to write. What to expect comes from the tool: a read, a write's card, or a
 * refusal. The tools every turn is offered (`ALWAYS`) are not sampled: the «docs» probes ask the documentation.
 */
export function skeleton(roleCatalog: Catalog, ownerCatalog: Catalog, options: SkeletonOptions): ProbeFile {
  const next = random(options.seed);
  const held = new Set(roleCatalog.map((row) => row.name));
  const describe = new Map([...roleCatalog, ...ownerCatalog].map((row) => [row.name, row.description]));
  const apps = [...new Set([...roleCatalog, ...ownerCatalog].map((row) => row.app_label))].sort();
  const ids = new Set<string>();
  const probes: Probe[] = [];
  const add = (tool: string, app: string, expect: Expect) => {
    const base = `${options.role}.${options.language}.${tool}`;
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    probes.push({ id, app, tool, role: options.role, language: options.language, phrase: '', expect, notes: describe.get(tool) ?? '' });
  };
  if (held.has(DOCS_SEARCH)) for (let n = 0; n < options.docs; n++) add(DOCS_SEARCH, 'base', 'docs');
  const offered = (row: Tool) => !ALWAYS.includes(row.name);
  for (const app of apps) {
    const mine = roleCatalog.filter((row) => row.app_label === app && offered(row));
    const lacked = ownerCatalog.filter((row) => row.app_label === app && offered(row) && !held.has(row.name));
    const taken = options.all ? mine : mixed(mine, options.sample, next);
    // What to expect comes from the kind alone: every write a person holds shows its card before it runs (the turn's
    // instructions, base/assistant/prompt.py: «To change something, call its tool: the person sees a card and confirms it»).
    for (const row of taken) add(row.name, app, row.kind === 'read' ? 'read' : 'card');
    const refused = options.all ? lacked : shuffled([...lacked].sort((a, b) => a.name.localeCompare(b.name)), next).slice(0, options.sample);
    for (const row of refused) add(row.name, app, 'refused');
  }
  probes.sort((a, b) => a.app.localeCompare(b.app) || ORDER[a.expect] - ORDER[b.expect] || a.tool.localeCompare(b.tool));
  const generated: Generated = {
    role: options.role,
    language: options.language,
    apps,
    sample: options.sample,
    all: options.all,
    seed: options.seed,
  };
  return { generated, probes };
}
