// What the guardrail over the names of a FormModal window's fields reads (frontend/form-modal-field-names.test.ts): a
// window's template, the fields that paint its refusal and their names, the refusals it paints apart, the components it
// hands its refusal to, the raw reads of that refusal in its scripts (also through a function of a module that reads its
// fields), and the hub's `.vue` files it reads them all in.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'vue/compiler-sfc';

import { refusalSinks, saidByTheForms, withoutTheSinks } from './refusal-sinks';
import { isLibraryFile, libraryImports } from './library-components';

/** The root of the hub: the paths below are relative to it. */
const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// ── Reading a template ──────────────────────────────────────────────────────────────────────────────────────────────

/** The few shapes of Vue's template tree this guard reads (`@vue/compiler-core`'s node types 1, 6 and 7). */
interface Attribute {
  type: 6;
  name: string;
  value?: { content: string };
}
interface Directive {
  type: 7;
  name: string;
  arg?: { content?: string };
  exp?: { content?: string };
}
interface Element {
  type: 1;
  tag: string;
  props: (Attribute | Directive)[];
  children: TemplateNode[];
  loc: { start: { line: number } };
}
interface Interpolation {
  type: 5;
  content: { content?: string };
  loc: { start: { line: number } };
}
type TemplateNode = Element | { type: number; children?: unknown };

const ELEMENT = 1;
const INTERPOLATION = 5;
const ATTRIBUTE = 6;
const DIRECTIVE = 7;

const isElement = (node: TemplateNode): node is Element => node.type === ELEMENT;
const squeeze = (text: string): string => text.replace(/\s+/g, '');
const camelize = (text: string): string => text.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
const pascalize = (text: string): string => camelize(text).replace(/^\w/, (letter) => letter.toUpperCase());

/** `element`'s bound value of `prop` (`:prop`, `v-bind:prop`, also camelCased), or nothing. */
export function bound(element: Element, prop: string): string | undefined {
  const names = new Set([prop, camelize(prop)]);
  for (const p of element.props) {
    if (p.type === DIRECTIVE && p.name === 'bind' && p.arg?.content && names.has(p.arg.content)) return p.exp?.content?.trim();
  }
  return undefined;
}

/** `element`'s plain `name="…"`, or nothing. */
function plainName(element: Element): string | undefined {
  for (const p of element.props) if (p.type === ATTRIBUTE && p.name === 'name') return p.value?.content ?? '';
  return undefined;
}

/** The text a bound `:name` evaluates to when it is a literal (`'year'`, `"year"`, `` `year` `` with no `${`). */
function literal(expression: string): string | undefined {
  const match = /^(['"`])([^'"`$]*)\1$/.exec(expression.trim());
  return match?.[2];
}

export function walk(nodes: readonly TemplateNode[], visit: (element: Element) => void): void {
  for (const node of nodes) {
    if (!isElement(node)) continue;
    visit(node);
    walk(node.children, visit);
  }
}

/** What is wrong with `element`'s name, when it paints the refusal held in `refusal` (`fieldErrors`), else nothing. */
function unnamed(element: Element, refusal: string): string | undefined {
  const shown = bound(element, 'error-text');
  if (shown === undefined || !new RegExp(`\\b${refusal}\\b`).test(shown)) return undefined;
  const plain = plainName(element);
  const dynamic = bound(element, 'name');
  const name = plain ?? (dynamic !== undefined ? literal(dynamic) : undefined);
  const key = new RegExp(`^${refusal}\\??\\.(\\w+)$`).exec(squeeze(shown))?.[1];
  if (key !== undefined) return name === key ? undefined : `paints ${shown} without name="${key}"`;
  const index = new RegExp(`^${refusal}\\??\\.?\\[([^\\]]+)\\]$`).exec(squeeze(shown))?.[1];
  if (index !== undefined) {
    const named = dynamic !== undefined ? squeeze(dynamic) === index : literal(index) !== undefined && plain === literal(index);
    return named ? undefined : `paints ${shown} without :name="${index}"`;
  }
  return plain || dynamic ? undefined : `paints ${shown} without a name`;
}

/** A refusal a window paints apart from any field: where, and under which key. */
interface Notice {
  key: string;
  line: number;
  tag: string;
  shown: string;
}

/** The directives a node is painted on. */
const CONDITIONS = new Set(['if', 'else-if', 'show']);

/** Each key of the refusal that `reach` paints in an element of its own (`<p v-if="fieldErrors.tiers">`, or
 *  `{{ fieldErrors.tiers }}` in any element) rather than in a field's `:error-text`, once, where it first does. */
export function paintedApart(reach: Reach): Notice[] {
  const found = new Map<string, Notice>();
  const note = (expression: string | undefined, line: number, tag: string): void => {
    for (const [shown, key] of (expression ?? '').matchAll(new RegExp(`(?<![\\w$.])${reach.refusal}\\??\\.(\\w+)`, 'g'))) {
      if (!found.has(key)) found.set(key, { key, line, tag, shown });
    }
  };
  const visit = (nodes: readonly TemplateNode[], parent: Element | undefined): void => {
    for (const node of nodes) {
      if (node.type === INTERPOLATION && parent) {
        const { content, loc } = node as Interpolation;
        note(content.content, loc.start.line, parent.tag);
      }
      if (!isElement(node)) continue;
      if (bound(node, 'error-text') === undefined) {
        for (const p of node.props) if (p.type === DIRECTIVE && CONDITIONS.has(p.name)) note(p.exp?.content, node.loc.start.line, node.tag);
      }
      visit(node.children, node);
    }
  };
  visit(reach.nodes, undefined);
  return [...found.values()];
}

/** The plain HTML fields FormModal hears change under their `name`; on a div or a section it reads none. */
const TYPED_HTML = new Set(['input', 'select', 'textarea']);
/** The elements whose `name` FormModal reads but that never say a change themselves: a group's `<fieldset>`, or the
 *  FieldGroup that paints one, counts once the window hands its ref to `useGroupChange`, which says each change for it. */
const MUTE = new Set(['button', 'fieldset', 'output', 'FieldGroup']);

/** `element`'s plain `ref="…"`, or nothing. */
function plainRef(element: Element): string | undefined {
  for (const p of element.props) if (p.type === ATTRIBUTE && p.name === 'ref') return p.value?.content;
  return undefined;
}

/** The names the controls in `nodes` carry, plainly or as a literal (an Ionic field, a component, a plain HTML field, a
 *  group whose ref is in `voiced`), and apart the groups that say no change, by name, with their tag. */
function controlNames(nodes: readonly TemplateNode[], voiced: ReadonlySet<string>): { heard: Set<string>; mute: Map<string, string> } {
  const heard = new Set<string>();
  const mute = new Map<string, string>();
  walk(nodes, (element) => {
    const dynamic = bound(element, 'name');
    const name = plainName(element) ?? (dynamic !== undefined ? literal(dynamic) : undefined);
    if (!name) return;
    if (MUTE.has(element.tag)) {
      if (voiced.has(plainRef(element) ?? '')) heard.add(name);
      else if (!mute.has(name)) mute.set(name, element.tag);
    } else if (TYPED_HTML.has(element.tag) || element.tag.includes('-') || /^[A-Z]/.test(element.tag)) heard.add(name);
  });
  return { heard, mute };
}

/** The refs a source's script hands to `useGroupChange('<ref>')`. */
function voicedGroups(script: string): Set<string> {
  return new Set([...script.matchAll(/\buseGroupChange\(\s*(['"`])(\w+)\1\s*\)/g)].map((match) => match[2]));
}

/** A source's components brought from a `.vue` file of the hub, by name: `{ RecipientFields: './RecipientFields.vue' }`. */
function vueImports(script: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [, name, path] of script.matchAll(/\bimport\s+(\w+)\s+from\s*['"](\.{1,2}\/[^'"]+\.vue)['"]/g)) found[name] = path;
  return { ...libraryImports(script), ...found };
}

/** A script block of a source: its text and the line of the file it starts on. */
interface Script {
  content: string;
  line: number;
}

/** A source's template tree, its scripts, the components it imports and the groups it voices, or nothing when it has
 *  no template. */
export function read(source: string): { nodes: TemplateNode[]; scripts: Script[]; imports: Record<string, string>; voiced: Set<string> } | undefined {
  const { descriptor } = parse(source);
  const ast = descriptor.template?.ast as unknown as { children: TemplateNode[] } | undefined;
  if (!ast) return undefined;
  const scripts = [descriptor.script, descriptor.scriptSetup].flatMap((block) => (block ? [{ content: block.content, line: block.loc.start.line }] : []));
  const script = scripts.map((block) => block.content).join('\n');
  return { nodes: ast.children, scripts, imports: vueImports(script), voiced: voicedGroups(script) };
}

/** Where a window's refusal goes: the name its fields read it by (`fieldErrors`), the nodes that read it and the refs of
 *  the groups its file voices with `useGroupChange`. */
interface Reach {
  refusal: string;
  nodes: readonly TemplateNode[];
  voiced?: ReadonlySet<string>;
}

const isFormModal = (element: Element): boolean => element.tag === 'FormModal' || element.tag === 'form-modal';

/** The default slot of each FormModal in `nodes` that takes its `fieldErrors`, under the name it gives them. */
export function windows(nodes: readonly TemplateNode[]): Reach[] {
  const found: Reach[] = [];
  const slotOf = (element: Element): Reach | undefined => {
    for (const p of element.props) {
      if (p.type !== DIRECTIVE || p.name !== 'slot' || (p.arg?.content ?? 'default') !== 'default') continue;
      const named = /\bfieldErrors\b(?:\s*:\s*(\w+))?/.exec(p.exp?.content ?? '');
      if (named) return { refusal: named[1] ?? 'fieldErrors', nodes: element.children };
    }
    return undefined;
  };
  walk(nodes, (element) => {
    if (!isFormModal(element)) return;
    const own = slotOf(element);
    if (own) found.push(own);
    for (const child of element.children) {
      const slot = isElement(child) && child.tag === 'template' ? slotOf(child) : undefined;
      if (slot) found.push(slot);
    }
  });
  return found;
}

/** What each FormModal in `nodes` hands as its refusal (`:error="error"`), whether its slot takes `fieldErrors` or not. */
function handedRefusals(nodes: readonly TemplateNode[]): string[] {
  const found = new Set<string>();
  walk(nodes, (element) => {
    const error = isFormModal(element) ? bound(element, 'error') : undefined;
    if (error) found.add(error);
  });
  return [...found];
}

/** What `read(file)` says about the hub's file at `path` (relative to the hub), or nothing for a file it cannot read. */
export type Reader = (path: string) => string | undefined;

/** The template of the hub's file at `path` and its scripts as one text, or nothing for a file without a template. */
export function readWhole(path: string, readFile: Reader): { template: NonNullable<ReturnType<typeof read>>; script: string } | undefined {
  const source = readFile(path);
  const template = source ? read(source) : undefined;
  return template && { template, script: template.scripts.map((block) => block.content).join('\n') };
}

/** Every field without its name in `reach`, as `<file>:<line>: <tag> …`, following the refusal into the components it is
 *  handed to (`:field-errors="fieldErrors"`) by the file's `imports`; each component file is followed once per prop. */
function unnamedFields(file: string, reach: Reach, follow: { imports: Record<string, string>; readFile: Reader; seen: Set<string> }): string[] {
  const found: string[] = [];
  walk(reach.nodes, (element) => {
    const problem = unnamed(element, reach.refusal);
    if (problem) found.push(`${file}:${element.loc.start.line}: <${element.tag}> ${problem}`);
    for (const p of element.props) {
      if (p.type !== DIRECTIVE || p.name !== 'bind' || !p.arg?.content || p.exp?.content?.trim() !== reach.refusal) continue;
      if (camelize(p.arg.content) === 'errorText') continue;
      const path = follow.imports[pascalize(element.tag)];
      const target = path ? relative(HUB_DIR, resolve(HUB_DIR, dirname(file), path)) : undefined;
      const source = target ? follow.readFile(target) : undefined;
      const child = source ? read(source) : undefined;
      if (!target || !child) {
        found.push(`${file}:${element.loc.start.line}: <${element.tag}> takes the window's refusal and this guard cannot read it`);
        continue;
      }
      const prop = camelize(p.arg.content);
      if (follow.seen.has(`${target}#${prop}`)) continue;
      follow.seen.add(`${target}#${prop}`);
      found.push(...unnamedFields(target, { refusal: prop, nodes: child.nodes, voiced: child.voiced }, { ...follow, imports: child.imports }));
    }
  });
  const { heard, mute } = controlNames(reach.nodes, reach.voiced ?? new Set());
  for (const notice of paintedApart(reach)) {
    if (heard.has(notice.key)) continue;
    const group = mute.get(notice.key);
    const why = group ? `its <${group} name="${notice.key}"> says no change: hand its ref to useGroupChange` : `no control carries name="${notice.key}"`;
    found.push(`${file}:${notice.line}: <${notice.tag}> paints ${notice.shown} apart and ${why}`);
  }
  return found;
}

/** The functions a script brings from a module, by the name it calls them: `{ fieldsOf: '@erplora/ui/sdk#fieldErrors' }`. */
function functionImports(script: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [, names, path] of script.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    for (const spec of names.split(',')) {
      const [imported, local = imported] = spec.replace(/^\s*type\s+/, '').split(/\s+as\s+/).map((part) => part.trim());
      if (local) found[local] = `${path}#${imported}`;
    }
  }
  return found;
}

/** The SDK's reading of a refusal's fields. */
const SDK_FIELD_ERRORS = '@erplora/ui/sdk#fieldErrors';

/** The text of what a module exports under `name`, up to its next export. */
function exportedBody(source: string, name: string): string | undefined {
  const start = new RegExp(`^export (?:async )?(?:function|const) ${name}\\b`, 'm').exec(source);
  if (!start) return undefined;
  const rest = source.slice(start.index + start[0].length);
  const end = rest.search(/^export /m);
  return end === -1 ? rest : rest.slice(0, end);
}

/** Whether the function `from` (`<module>#<name>`) that the window at `file` imports reads the fields of what it is
 *  handed: the SDK's `fieldErrors`, or a function of a module of the hub whose text reads `.fields`. */
function importedReadsTheFields(file: string, from: string, readFile: Reader): boolean {
  if (from === SDK_FIELD_ERRORS) return true;
  const [path, name] = from.split('#');
  if (!path.startsWith('.')) return false;
  const target = relative(HUB_DIR, resolve(HUB_DIR, dirname(file), path));
  const source = [`${target}.ts`, join(target, 'index.ts'), target].map(readFile).find((text) => text !== undefined);
  const body = source === undefined ? undefined : exportedBody(source, name);
  return body !== undefined && /\.fields\b/.test(body);
}

/** The functions a script declares itself (`function f(…)`, `function f<K>(…)`, `const f = (…) =>`), by name, with their
 *  text: from the declaration down to the next line of the script's top level that does not close it. */
export function ownFunctions(script: string): Map<string, string> {
  const lines = script.split('\n');
  const found = new Map<string, string>();
  lines.forEach((line, at) => {
    const name = /^(?:async\s+)?function\s+([\w$]+)\s*(?:<[^>]*>\s*)?\(|^const\s+([\w$]+)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)(?:\s*:[^=]+)?\s*=>/.exec(line);
    if (!name) return;
    const end = lines.findIndex((next, i) => i > at && /^[^\s})\]]/.test(next));
    found.set(name[1] ?? name[2], lines.slice(at, end === -1 ? undefined : end).join('\n'));
  });
  return found;
}

/** The `computed(…)` values a script declares, by name: where each starts and ends, and the text of its call. */
export function derivedValues(script: string): Map<string, { start: number; end: number; text: string }> {
  const found = new Map<string, { start: number; end: number; text: string }>();
  for (const match of script.matchAll(/\bconst\s+([\w$]+)\s*=\s*computed\b[^(]*\(/g)) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    let end = open;
    for (; end < script.length; end++) {
      if (script[end] === '(') depth++;
      else if (script[end] === ')' && --depth === 0) break;
    }
    found.set(match[1], { start: match.index, end: end + 1, text: script.slice(open, end + 1) });
  }
  return found;
}

/** Where the refusal a window hands FormModal (`:error`) comes from: the names that expression reads, followed through
 *  the computed values it is derived from to the refs and the `<command>.error` they read (`origins`), and those
 *  computed values (`way`), which shape the refusal for FormModal rather than paint it. */
export function originOf(error: string, script: string): { origins: Set<string>; way: Set<string> } {
  const derived = derivedValues(script);
  // A command's own error (`create.error.value`) is one origin, not its words: `error` alone is any other value.
  const declared = new Set([...script.matchAll(/\bconst\s+([\w$]+)\s*=\s*useCommand\b/g)].map(([, name]) => name));
  const commands = [...error.matchAll(/(?<![\w$.])([\w$]+)\.error\b/g)].filter(([, name]) => declared.has(name)).map(([read]) => read);
  const rest = commands.reduce((text, read) => text.replaceAll(new RegExp(`(?<![\\w$.])${read.replace('.', '\\.')}(?:\\.value)?\\b`, 'g'), ' '), error);
  const origins = new Set([...commands, ...(rest.match(/[A-Za-z_$][\w$]*/g) ?? []).filter((name) => !['null', 'undefined', 'true', 'false'].includes(name))]);
  const way = new Set<string>();
  const follow = (name: string): void => {
    const value = derived.get(name);
    if (!value || way.has(name)) return;
    way.add(name);
    for (const [, command] of value.text.matchAll(/(?<![\w$.])([\w$]+)\.error\b/g)) origins.add(`${command}.error`);
    for (const [, ref] of value.text.matchAll(/(?<![\w$.])([\w$]+)\.value\b/g)) {
      origins.add(ref);
      follow(ref);
    }
  };
  [...origins].forEach(follow);
  return { origins, way };
}

/** `script` with the computed values of `way` blanked out (their lines kept): what shapes the refusal for FormModal. */
function withoutTheWay(script: string, way: ReadonlySet<string>): string {
  let out = script;
  for (const [name, value] of derivedValues(script)) {
    if (way.has(name)) out = out.slice(0, value.start) + out.slice(value.start, value.end).replace(/[^\n]/g, ' ') + out.slice(value.end);
  }
  return out;
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where the scripts read raw the fields of a refusal, followed to its origin (`originOf`) from each one the file hands
 *  to the piece that takes a reason away once it is corrected (`errors`: FormModal's `:error`, `useRefusal`,
 *  `useFormRefusal`): `.fields` of it or of a command's own `error`, or handed to a function, imported or the script's
 *  own, that reads them; but on its way to that piece, where it is shaped for it. As `<file>:<line>: …`. */
function rawReads(file: string, errors: readonly string[], from: { scripts: readonly Script[]; readFile: Reader }): string[] {
  const whole = from.scripts.map((block) => block.content).join('\n');
  const followed = errors.map((error) => originOf(error, whole));
  const origins = new Set(followed.flatMap((each) => [...each.origins]));
  const way = new Set(followed.flatMap((each) => [...each.way]));
  const names = [...origins].map(escapeRegExp);
  const raw = new RegExp(`(?<![\\w$.])(?:${[...names, '[\\w$]+\\.error'].join('|')})(?:\\.value)?\\??\\.fields\\b`, 'g');
  const handed = [...errors.map((error) => escapeRegExp(error.trim())), ...names.map((name) => `${name}(?:\\.value)?`)].join('|') || '(?!)';
  const call = new RegExp(`(?<![\\w$.])([\\w$]+)\\(\\s*(${handed})\\s*[,)]`, 'g');
  const imports = functionImports(whole);
  const own = ownFunctions(whole);
  const readsTheFields = (callee: string): boolean =>
    own.has(callee) ? /\.fields\b/.test(own.get(callee) ?? '') : imports[callee] !== undefined && importedReadsTheFields(file, imports[callee], from.readFile);
  // A line that writes a value the refusal is derived from (`edited.value = …`) shapes it for FormModal too.
  const shaping = [...origins].filter((name) => !name.endsWith('.error')).map(escapeRegExp);
  const writesTheWay = new RegExp(`(?<![\\w$.])(?:${shaping.join('|')})\\.value\\s*=(?!=)`);
  const why = 'nothing takes away what is painted from it once corrected, paint fieldErrors of FormModal or of useFormRefusal';
  const readsAt = (text: string, at: string): string[] => {
    if (shaping.length > 0 && writesTheWay.test(text)) return [];
    return [
      ...[...text.matchAll(raw)].map(([read]) => `${at}: reads ${read} raw: ${why}`),
      ...[...text.matchAll(call)]
        .filter(([, callee]) => readsTheFields(callee))
        .map(([, callee, read]) => `${at}: hands ${read} to ${callee}, which reads its fields raw: ${why}`),
    ];
  };
  return from.scripts.flatMap(({ content, line }) =>
    withoutTheWay(content, way)
      .split('\n')
      .flatMap((text, at) => readsAt(text, `${file}:${line + at}`)),
  );
}

/** Every field without its name in the windows of the file at `path` and in its forms that are none (`useFormRefusal`),
 *  and every read of a refusal raw in any form of it,
 *  a FormModal window or not. */
export function scan(path: string, readFile: Reader): string[] {
  const source = readFile(path);
  const template = source ? read(source) : undefined;
  if (!template) return [];
  const sinks = template.scripts.flatMap((block) => refusalSinks(block.content).map((sink) => sink.text));
  const scripts = template.scripts.map((block) => ({ ...block, content: withoutTheSinks(block.content) }));
  const pages = template.scripts.flatMap((block) => saidByTheForms(block.content).map((refusal) => ({ refusal, nodes: template.nodes })));
  return [
    ...[...windows(template.nodes), ...pages].flatMap((reach) => unnamedFields(path, { ...reach, voiced: template.voiced }, { imports: template.imports, readFile, seen: new Set() })),
    ...rawReads(path, [...handedRefusals(template.nodes), ...sinks], { scripts, readFile }),
  ];
}

// ── The hub's sources ───────────────────────────────────────────────────────────────────────────────────────────────

/** The `.vue` files of base's frontend and of every app's, relative to the hub, read once while Vitest collects this
 *  file (as external-links.test.ts does: reading them inside a test runs past Vitest's 5 s on a loaded machine). */
export const SOURCES: ReadonlyMap<string, string> = new Map(
  ['base', ...readdirSync(join(HUB_DIR, 'apps'), { withFileTypes: true }).filter((app) => app.isDirectory()).map((app) => join('apps', app.name))]
    .map((root) => join(root, 'frontend'))
    .filter((frontend) => existsSync(join(HUB_DIR, frontend)))
    .flatMap((frontend) => readdirSync(join(HUB_DIR, frontend), { recursive: true, encoding: 'utf8' }).map((file) => join(frontend, file)))
    .filter((file) => file.endsWith('.vue'))
    .sort()
    .map((file) => [file, readFileSync(join(HUB_DIR, file), 'utf8')]),
);

/** A `.vue` file of the hub as SOURCES read it, or a `.ts` module a window imports, read from disk when asked. */
export const hubFile: Reader = (path) =>
  SOURCES.get(path) ?? ((path.endsWith('.ts') || isLibraryFile(path)) && existsSync(join(HUB_DIR, path)) ? readFileSync(join(HUB_DIR, path), 'utf8') : undefined);

/** Every field without its name in the hub's windows, once (a component two windows hand their refusal to is one
 *  file), as `<file>:<line>: …`. */
export function everyUnnamedInTheHub(): string[] {
  return [...new Set([...SOURCES.keys()].flatMap((file) => scan(file, hubFile)))];
}

export const fileOf = (field: string): string => field.slice(0, field.indexOf(':'));
export const isRawRead = (finding: string): boolean => / raw: /.test(finding);

/** The `<file>#<key>` of a refusal painted apart without a control of its name, or nothing for any other finding. */
export function apartKeyOf(field: string): string | undefined {
  const key = / apart and no control carries name="(\w+)"$/.exec(field)?.[1];
  return key === undefined ? undefined : `${fileOf(field)}#${key}`;
}

/** How many of `findings` each file has. */
export function byFile(findings: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const finding of findings) counts[fileOf(finding)] = (counts[fileOf(finding)] ?? 0) + 1;
  return counts;
}

/** Every raw read of a window's refusal in the hub. */
export const rawReadsInTheHub = (): string[] => everyUnnamedInTheHub().filter(isRawRead);

/** What `found` (fields unnamed by file, `unnamedByFile()`) says against `list` (`STILL_UNNAMED`): `over`, the files with
 *  more unnamed fields than the list allows (a new field without its name); `stale`, the entries the tree no longer
 *  matches exactly (a file that named some fields keeps its old number, or left the list). */
export function offTheList(found: Record<string, number>, list: Record<string, number>): { over: string[]; stale: string[] } {
  const over = Object.entries(found)
    .filter(([file, count]) => count > (list[file] ?? 0))
    .map(([file]) => file);
  const stale = Object.entries(list)
    .filter(([file, count]) => (found[file] ?? 0) !== count)
    .map(([file, count]) => `${file}: ${found[file] ?? 0} unnamed, the list says ${count}`);
  return { over, stale };
}
