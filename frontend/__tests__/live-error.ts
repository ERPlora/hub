// What the guardrail over how a screen says a read failed reads (frontend/live-error.test.ts): every state compared
// with `error` that feeds what a screen hands a piece as its error (`:error`) or what decides which branch a list paints
// (`v-if`, `v-else-if`, `v-show`), through the names of its script and the composables of its app. A live read says it
// failed with `readFailed`: while the stream tries again after the server answered it with an error, `status` says
// `reconnecting`, and a piece told `status === 'error'` paints its empty state.
import { dirname, join } from 'node:path/posix';

import { reasonsIn, uncommented } from './held-by';

const OPERAND = String.raw`[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*`;
const FAILED = String.raw`(?:'error'|"error")`;
const COMPARED = new RegExp(String.raw`(${OPERAND})\s*[!=]==?\s*${FAILED}|${FAILED}\s*[!=]==?\s*(${OPERAND})`, 'g');
const HANDED = /\s(?:(?::|v-bind:)error|v-if|v-else-if|v-show)="([^"]*)"/g;
/** The rule itself (base/frontend/lib/live-read.ts): what it compares is how a read says it failed, not a screen's own. */
const THE_RULE = new Set(['readFailed', 'readFailure']);

const withoutComments = (code: string): string => uncommented(code.replace(/<!--[\s\S]*?-->/g, ' '));

/** The names the file keeps a state of its own in: `const status = ref<…>(…)` or `shallowRef`. */
const ownStates = (code: string): Set<string> =>
  new Set([...code.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(?:shallowRef|ref)\b/g)].map((match) => match[1]));

/** `expr` with what each name it is made of works out in `code`, down to the rule, not into it. */
const worksOut = (expr: string, code: string): string =>
  [expr, ...[...reasonsIn(expr, code)].filter(([name]) => !THE_RULE.has(name)).map(([, body]) => body)].join(' · ');

const names = (text: string): string[] => [...text.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)].map((match) => match[0]);

/** The module each name imported from a path of the app comes from: `{ useListErrors: '../composables/useListErrors' }`. */
function importedFrom(code: string): Map<string, string> {
  const from = new Map<string, string>();
  for (const [, list, path] of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']*)'/g)) {
    for (const part of list.split(',')) {
      const name = part.trim().split(/\s+as\s+/).at(-1);
      if (name) from.set(name, path);
    }
  }
  return from;
}

/** What each name destructured from a call hands back, and the call: `const { tableError: e } = useX(…)` → e: [tableError, useX]. */
function destructured(code: string): Map<string, [string, string]> {
  const made = new Map<string, [string, string]>();
  for (const [, list, call] of code.matchAll(/\bconst\s*\{([^}]*)\}\s*=\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
    for (const part of list.split(',')) {
      const [given, local = given] = part.split(':').map((side) => side.trim());
      if (given) made.set(local, [given, call]);
    }
  }
  return made;
}

/** Each state compared with `error` in `feed`, but those a file keeps in a ref of its own. */
function compared(feed: string, own: Set<string>): string[] {
  return [...feed.matchAll(COMPARED)].map((match) => match[1] ?? match[2]).filter((operand) => !own.has(operand.split(/\??\./)[0]));
}

interface Screen {
  file: string;
  code: string;
  /** The source of another file of the hub by its path. */
  read: (path: string) => string | undefined;
}

/** The states `expr` compares with `error` in the screen, with the composables of its app it reads through. */
function feedOf({ file, code, read }: Screen, expr: string): string[] {
  const full = worksOut(expr, code);
  const found = compared(full, ownStates(code));
  const from = importedFrom(code);
  const made = destructured(code);
  for (const name of new Set(names(full))) {
    const [given, call] = made.get(name) ?? [];
    const path = call && from.get(call);
    if (!given || !path) continue;
    const base = join(dirname(file), path);
    const module = [`${base}.ts`, `${base}/index.ts`, base].map(read).find((text) => text !== undefined);
    if (module !== undefined) found.push(...compared(worksOut(given, withoutComments(module)), ownStates(module)));
  }
  return found;
}

/** Every state `file` compares with `error` to tell a piece it failed, as `<file>#<what is compared>`, once each, in the
 *  order they are met. `read` gives the source of another file of the hub by its path, for the composables it uses. */
export function failureByState(file: string, code: string, read: (path: string) => string | undefined): string[] {
  const plain = withoutComments(code);
  const found = [...plain.matchAll(HANDED)].flatMap((match) => feedOf({ file, code: plain, read }, match[1]));
  return [...new Set(found)].map((operand) => `${file}#${operand}`);
}

const LIVE_CALL = String.raw`(?:useLive|useLiveList|useLiveAllRows)\s*(?:<[^>\n]*>)?\(`;

/** The names a file keeps a live read in: `const list = useLive(…)`, also behind a condition (`admin ? useLive(…) : …`). */
const liveReads = (code: string): string[] =>
  [...code.matchAll(new RegExp(String.raw`\bconst\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:[^;\n=]*\?\s*)?${LIVE_CALL}`, 'g'))].map((m) => m[1]);

/** The name `status` is kept in by each destructuring of `from`: `const { status: shown } = …` → `shown`. */
function destructuredStatus(code: string, from: string): string[] {
  const found: string[] = [];
  for (const [, list] of code.matchAll(new RegExp(String.raw`\bconst\s*\{([^}]*)\}\s*=\s*${from}`, 'g'))) {
    const part = list.split(',').map((side) => side.split(':').map((name) => name.trim())).find(([given]) => given === 'status');
    if (part) found.push(part[1] ?? part[0]);
  }
  return found;
}

/** Every status of a live read of `file` it compares with `error`, anywhere, whatever the comparison feeds: as
 *  `<file>#<what is compared>`, once each, in the order they are met. A live read says it failed with `readFailed`. */
export function liveStatusCompared(file: string, code: string): string[] {
  const plain = withoutComments(code);
  const reads = liveReads(plain);
  const states = new Set([
    ...destructuredStatus(plain, LIVE_CALL),
    ...reads.flatMap((read) => destructuredStatus(plain, String.raw`${read}\s*;`)),
  ]);
  const isLive = (operand: string): boolean => {
    const [head, second] = operand.split(/\??\./);
    return states.has(head) || (reads.includes(head) && second === 'status');
  };
  const found = [...plain.matchAll(COMPARED)].map((match) => match[1] ?? match[2]).filter(isLive);
  return [...new Set(found)].map((operand) => `${file}#${operand}`);
}
