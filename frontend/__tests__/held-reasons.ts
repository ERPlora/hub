// What the guardrail over the reasons a form keeps by itself reads (frontend/form-modal-field-names.test.ts): a field that
// paints under itself (`:error-text`), or a form component handed the reasons of its fields (`:errors`, `:field-errors`),
// a ref of the form's own (`ref`, `shallowRef`, or one a composable of the hub hands back) that no change of a field
// writes and that asks nothing of what the form holds now. What such a ref says stays once the person corrects the
// field, until the next try; handed to FormModal or useFormRefusal with `judged()`, it goes as soon as its field changes.
import { dirname, join } from 'node:path';

import { bound, derivedValues, hubFile, ownFunctions, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';
import { argumentsOf } from './refusal-sinks';

const WHY =
  'which keeps its reason until the next try: hand the reason to FormModal or useFormRefusal with judged({ <field>: … }), which takes it away once the field is corrected';
/** What paints a reason: a field's under it, or a form component handed the reasons of its fields. */
const PAINTS = ['error-text', 'errors', 'field-errors'];
/** The events of a field that say its value changed; leaving a field changes nothing. */
const CHANGES = /^(?:ion-?input|ion-?change|input|change|update:.+)$/i;
const DIRECTIVE = 7;

type Nodes = NonNullable<ReturnType<typeof readWhole>>['template']['nodes'];

const declaresRef = (source: string, name: string): boolean => new RegExp(`\\bconst\\s+${name}\\s*(?::[^=]+)?=\\s*(?:shallowRef|ref)\\b`).test(source);

/** `text` without its strings, but what a template literal interpolates. */
const unquoted = (text: string): string =>
  text
    .replace(/(['"])(?:\\.|(?!\1).)*\1/g, ' ')
    .replace(/`(?:\\.|[^`])*`/g, (literal) => [...literal.matchAll(/\$\{([^}]*)\}/g)].map(([, inner]) => inner).join(' '));

/** The names `text` reads as values: after no dot and not called. */
const valuesIn = (text: string): string[] => [...unquoted(text).matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$]|\s*\()/g)].map(([, name]) => name);
/** The names `text` calls (`estimated(item)`). */
const callsIn = (text: string): string[] => [...unquoted(text).matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)].map(([, name]) => name);

/** `text` with the subscript of each ref of `held` left out: the row that picks a kept reason (`rowErrors[item.id]`) asks
 *  nothing of what the form holds. */
function unindexed(text: string, held: ReadonlySet<string>): string {
  if (held.size === 0) return text;
  return text.replace(new RegExp(`(?<![\\w$.])(${[...held].join('|')})((?:\\.value)?)\\s*\\[[^\\]]*\\]`, 'g'), '$1$2');
}

/** The refs the form at `file` keeps: those its script declares, and those a composable of the hub, imported from a path,
 *  hands back after declaring them so (`const { amountError } = useAmountSave(…)`). */
function heldRefs(file: string, script: string, readFile: Reader): Set<string> {
  const held = new Set([...script.matchAll(/\bconst\s+([\w$]+)\s*(?::[^=]+)?=\s*(?:shallowRef|ref)\b/g)].map(([, name]) => name));
  const modules = new Map<string, string>();
  for (const [, names, path] of script.matchAll(/\bimport\s*\{([^}]*)\}\s*from\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    for (const name of names.split(',').map((spec) => spec.split(/\s+as\s+/).pop()?.trim() ?? '')) if (name.startsWith('use')) modules.set(name, path);
  }
  for (const [, names, call] of script.matchAll(/\bconst\s*\{([^}]*)\}\s*=\s*(use\w+)\s*\(/g)) {
    const path = modules.get(call);
    const target = path && join(dirname(file), path);
    const source = target && [`${target}.ts`, join(target, 'index.ts'), target].map(readFile).find((text) => text !== undefined);
    if (!source) continue;
    for (const [given, local = given] of names.split(',').map((spec) => spec.split(':').map((part) => part.trim()))) {
      if (local && declaresRef(source, given)) held.add(local);
    }
  }
  return held;
}

/** What tells what the form holds now, but for what a field's change writes: the values its fields are bound to
 *  (`v-model`), what the component takes with `defineModel`, its props and the row of a list a field is in. */
function liveNames(nodes: Nodes, script: string): Set<string> {
  const live = new Set(['props', ...[...script.matchAll(/\bconst\s+([\w$]+)\s*=\s*defineModel\b/g)].map(([, name]) => name)]);
  walk(nodes, (element) => {
    for (const p of element.props) {
      if (p.type !== DIRECTIVE) continue;
      const expression = p.exp?.content ?? '';
      if (p.name === 'model') live.add(/^\s*([\w$]+)/.exec(expression)?.[1] ?? '');
      if (p.name === 'for') for (const name of valuesIn(expression.split(/\s+(?:in|of)\s+/)[0])) live.add(name);
    }
  });
  return live;
}

/** Every name `expression` reads, followed through the computed values and the script's own functions it reaches. */
function reads(expression: string, script: string, held: ReadonlySet<string>): Set<string> {
  const derived = derivedValues(script);
  const own = ownFunctions(script);
  const found = new Set<string>();
  const seen = new Set<string>();
  const visit = (text: string): void => {
    const plain = unindexed(text, held);
    for (const name of [...valuesIn(plain), ...callsIn(plain)]) {
      found.add(name);
      const next = derived.get(name)?.text ?? own.get(name);
      if (next !== undefined && !seen.has(name)) {
        seen.add(name);
        visit(next);
      }
    }
  };
  visit(expression);
  return found;
}

/** The refs of `held` a change of a field writes: in a watch of anything but the window's opening, or in the handler of
 *  a field's change, inline or in the script's functions it calls. */
function writtenOnAChange(script: string, nodes: Nodes, held: ReadonlySet<string>): Set<string> {
  const own = ownFunctions(script);
  const texts: string[] = [];
  const seen = new Set<string>();
  const take = (text: string): void => {
    texts.push(text);
    for (const name of [...valuesIn(text), ...callsIn(text)]) {
      const body = own.get(name);
      if (body !== undefined && !seen.has(name)) {
        seen.add(name);
        take(body);
      }
    }
  };
  for (const match of script.matchAll(/\bwatch\s*\(/g)) {
    const [source, callback] = argumentsOf(script, match.index + match[0].length);
    if (source && callback && !/\bopen\b/.test(source.text)) take(callback.text);
  }
  walk(nodes, (element) => {
    for (const p of element.props) if (p.type === DIRECTIVE && p.name === 'on' && CHANGES.test(p.arg?.content ?? '')) take(p.exp?.content ?? '');
  });
  const writes = (name: string): RegExp => new RegExp(`(?<![\\w$.])${name}(?:\\.[\\w$]+|\\s*\\[[^\\]]*\\])*\\s*=(?![=>])`);
  return new Set([...held].filter((name) => texts.some((text) => writes(name).test(text))));
}

/** Each field of the form at `path` that paints a reason the form keeps in a ref no change takes away, as
 *  `<file>:<line>: …`. */
export function heldReasons(path: string, readFile: Reader): string[] {
  const whole = readWhole(path, readFile);
  if (!whole) return [];
  const { template, script } = whole;
  const held = heldRefs(path, script, readFile);
  if (held.size === 0) return [];
  const changed = writtenOnAChange(script, template.nodes, held);
  const live = new Set([...liveNames(template.nodes, script), ...changed]);
  const found: string[] = [];
  walk(template.nodes, (element) => {
    for (const shown of PAINTS.map((prop) => bound(element, prop))) {
      if (shown === undefined) continue;
      const read = [...reads(shown, script, held)];
      const kept = read.filter((name) => held.has(name) && !changed.has(name));
      if (kept.length > 0 && !read.some((name) => live.has(name))) {
        found.push(`${path}:${element.loc.start.line}: <${element.tag}> paints ${shown} from ${kept.join(', ')}, ${WHY}`);
      }
    }
  });
  return found;
}

/** Every such field in the hub. */
export const heldReasonsInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => heldReasons(file, hubFile));
