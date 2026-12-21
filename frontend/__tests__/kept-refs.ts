// The refs a form of the hub keeps, as the guardrail over the reasons a form keeps by itself reads them (held-reasons.ts):
// those its script declares (`ref`, `shallowRef`) and those a composable of the hub, imported from a path, hands back,
// followed through the composables and the objects that hand them on to the path the form reads them by: the quote
// sheet read the reasons «Save» kept as `actions.problems`, two composables away. What a module outside the hub hands
// back (`useRefusal`'s `fieldErrors`) is no ref the form keeps.
import { dirname, join } from 'node:path';

import type { Reader } from './form-modal-field-names';
import { argumentsOf } from './refusal-sinks';

/** Where the bindings are read: the module (its imports, its own composables) and the text of the function in it. */
interface Where {
  path: string;
  text: string;
  body: string;
}

/** The refs kept by name (`problems`, `actions.problems`) and those the function hands back, by key (`''` the whole). */
interface Scope {
  kept: Set<string>;
  returned: Set<string>;
}

interface Context {
  readFile: Reader;
  /** What each composable hands back, by `<module>#<name>`; one being read hands nothing more, so a loop stops. */
  done: Map<string, Set<string>>;
}

/** Bindings that read others are read again until nothing more is found, at most this many times. */
const ROUNDS = 3;

/** `text` as a member path (`actions.problems`, a trailing `.value` reads the ref and names nothing), or nothing. */
function pathOf(text: string): string | undefined {
  const plain = text.trim().replace(/;$/, '').replace(/\?\./g, '.').replace(/\.value$/, '');
  return /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(plain) ? plain : undefined;
}

/** The keys under `path` that `kept` holds: `''` for `path` itself, `problems` of `actions` for `actions.problems`. */
const below = (path: string, kept: Iterable<string>): string[] =>
  [...kept].flatMap((name) => (name === path ? [''] : name.startsWith(`${path}.`) ? [name.slice(path.length + 1)] : []));

/** The names `keys` are kept under once given to `name`. */
const under = (name: string, keys: Iterable<string>): string[] => [...keys].map((key) => (key ? `${name}.${key}` : name));

/** The text of the function `name` declared at the top level of `text`, down to its closing line, or nothing. */
function bodyOf(text: string, name: string): string | undefined {
  const lines = text.split('\n');
  const declared = new RegExp(`^(?:export\\s+)?(?:async\\s+)?(?:function\\s+${name}\\b|const\\s+${name}\\s*=)`);
  const at = lines.findIndex((line) => declared.test(line));
  if (at === -1) return undefined;
  const end = lines.findIndex((line, i) => i > at && /^[^\s})\]]/.test(line));
  return lines.slice(at, end === -1 ? undefined : end).join('\n');
}

/** The composables `text` imports from a path of the hub, by the name it calls them, with the module's path from the hub. */
function importedComposables(path: string, text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, names, from] of text.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    for (const spec of names.split(',')) {
      const [imported, local = imported] = spec.trim().split(/\s+as\s+/).map((part) => part.trim());
      if (/^use[A-Z]/.test(imported)) found.set(local, join(dirname(path), from));
    }
  }
  return found;
}

/** The module of the hub at `target` (a path without its extension, or a folder with its index), or nothing. */
function moduleAt(target: string, readFile: Reader): { path: string; text: string } | undefined {
  for (const path of [`${target}.ts`, join(target, 'index.ts'), target]) {
    const text = readFile(path);
    if (text !== undefined) return { path, text };
  }
  return undefined;
}

/** The keys of the refs the composable `name` of `module` hands back. */
function handedBy(module: { path: string; text: string }, name: string, context: Context): Set<string> {
  const id = `${module.path}#${name}`;
  const known = context.done.get(id);
  if (known) return known;
  context.done.set(id, new Set());
  const body = bodyOf(module.text, name);
  const found = body === undefined ? new Set<string>() : scopeOf({ ...module, body }, context).returned;
  context.done.set(id, found);
  return found;
}

/** What a call of the composable `name` from `where` hands back: one imported from a path, or one of the same module. */
function callOf(where: Where, name: string, context: Context): Set<string> {
  const target = importedComposables(where.path, where.text).get(name);
  const module = target ? moduleAt(target, context.readFile) : bodyOf(where.text, name) !== undefined ? where : undefined;
  return module ? handedBy(module, name, context) : new Set();
}

/** The keys of the refs the expression `value` gives, in `scope`: a ref made there, what a composable hands back, a path. */
function keysOf(value: string, scope: Scope, calls: (name: string) => Set<string>): string[] {
  const text = value.trim();
  if (/^(?:shallowRef|ref)\b/.test(text)) return [''];
  const call = /^(use[A-Z][\w$]*)\s*(?:<[^>]*>)?\s*\(/.exec(text);
  if (call) return [...calls(call[1])];
  const path = pathOf(text);
  return path ? below(path, scope.kept) : [];
}

/** The refs `body` binds: `const x = …` and `const { a, b: c } = …`. */
function bind(body: string, scope: Scope, calls: (name: string) => Set<string>): void {
  for (const [, name, value] of body.matchAll(/\bconst\s+([\w$]+)\s*(?::[^=\n]+)?=(?![=>])\s*(.*)/g)) {
    for (const kept of under(name, keysOf(value, scope, calls))) scope.kept.add(kept);
  }
  for (const [, names, value] of body.matchAll(/\bconst\s*\{([^}]*)\}\s*=\s*(.*)/g)) {
    const keys = keysOf(value, scope, calls);
    for (const spec of names.split(',')) {
      const [given, local = given] = spec.split(':').map((part) => part.trim());
      if (/^[\w$]+$/.test(given)) for (const kept of under(local, below(given, keys))) scope.kept.add(kept);
    }
  }
}

/** The refs each `return { … }` of `body` hands back, by key. */
function handBack(body: string, scope: Scope, calls: (name: string) => Set<string>): void {
  for (const match of body.matchAll(/\breturn\s*\{/g)) {
    for (const { text } of argumentsOf(body, match.index + match[0].length)) {
      const [key, value = key] = text.split(/:(.*)/s).map((part) => part.trim());
      if (/^[\w$]+$/.test(key)) for (const kept of under(key, keysOf(value, scope, calls))) scope.returned.add(kept);
    }
  }
}

/** `text` without its comments: one before a key a function hands back would hide that key. */
const uncommented = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

function scopeOf(where: Where, context: Context): Scope {
  const scope: Scope = { kept: new Set(), returned: new Set() };
  const calls = (name: string): Set<string> => callOf(where, name, context);
  const body = uncommented(where.body);
  for (let round = 0; round < ROUNDS; round++) {
    const before = scope.kept.size + scope.returned.size;
    bind(body, scope, calls);
    handBack(body, scope, calls);
    if (scope.kept.size + scope.returned.size === before) break;
  }
  return scope;
}

/** The refs the script of the form at `file` keeps, by the name or the path it reads them by. */
export function keptRefs(file: string, script: string, readFile: Reader): Set<string> {
  return scopeOf({ path: file, text: script, body: script }, { readFile, done: new Map() }).kept;
}
