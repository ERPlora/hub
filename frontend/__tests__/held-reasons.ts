// What the guardrail over the reasons a form keeps by itself reads (frontend/form-modal-field-names.test.ts): a field that
// paints under itself (`:error-text`), a form component handed the reasons of its fields (`:errors`, `:field-errors`) or
// one of its own (`:customer-error`, which a field of that component marks itself with), a ref of the form's own (`ref`,
// `shallowRef`, or one the composables of the hub hand back, by the path the form reads it: `actions.problems`) that no
// change of a field writes and that asks nothing of what the form holds now. What such a ref says stays once the person
// corrects the field, until the next try; handed to FormModal or useFormRefusal with `judged()`, or to `useRefusal`, it
// goes as soon as its field changes.
import { dirname, join } from 'node:path';

import { bound, derivedValues, hubFile, ownFunctions, read, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';
import { keptRefs } from './kept-refs';
import { argumentsOf } from './refusal-sinks';

const WHY =
  'which keeps its reason until the next try: hand the reason to FormModal or useFormRefusal with judged({ <field>: … }), which takes it away once the field is corrected';
/** What paints a reason: a field's under it, or a form component handed the reasons of its fields. */
const PAINTS = ['error-text', 'errors', 'field-errors'];
/** A component's own prop for one field's reason (`customer-error`, `customerError`); `error` alone is FormModal's notice. */
const OWN_REASON = /^[a-z][\w-]*(?:-error|[a-z]Error)$/;
/** What a field of a component marks itself with: the reason under it, or being invalid. */
const MARKS = ['error-text', 'aria-invalid'];
/** The events of a field that say its value changed; leaving a field changes nothing. */
export const CHANGES = /^(?:ion-?input|ion-?change|input|change|update:.+)$/i;
const DIRECTIVE = 7;

type Nodes = NonNullable<ReturnType<typeof readWhole>>['template']['nodes'];
type Element = Parameters<typeof bound>[0];

/** `name` (a path, as `actions.problems`) as it is written in a regular expression. */
const literally = (name: string): string => name.replace(/[.$]/g, '\\$&');

/** `text` without its strings, but what a template literal interpolates. */
const unquoted = (text: string): string =>
  text
    .replace(/(['"])(?:\\.|(?!\1).)*\1/g, ' ')
    .replace(/`(?:\\.|[^`])*`/g, (literal) => [...literal.matchAll(/\$\{([^}]*)\}/g)].map(([, inner]) => inner).join(' '));

/** The names `text` reads as values: after no dot and not called. */
const valuesIn = (text: string): string[] => [...unquoted(text).matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$]|\s*\()/g)].map(([, name]) => name);
/** Each member path `text` reads and the paths it starts with: `actions`, `actions.problems` and `actions.problems.value`
 *  for `actions.problems.value?.customer_name`, which ends there. */
const pathsIn = (text: string): string[] =>
  [...unquoted(text).replace(/\?\./g, '.').matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+/g)].flatMap(([path]) =>
    path.split('.').map((_, at, parts) => parts.slice(0, at + 1).join('.')),
  );
/** The names `text` calls (`estimated(item)`). */
const callsIn = (text: string): string[] => [...unquoted(text).matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)].map(([, name]) => name);

/** `text` with the subscript of each ref of `held` left out: the row that picks a kept reason (`rowErrors[item.id]`) asks
 *  nothing of what the form holds. */
function unindexed(text: string, held: ReadonlySet<string>): string {
  if (held.size === 0) return text;
  return text.replace(new RegExp(`(?<![\\w$.])(${[...held].map(literally).join('|')})((?:\\.value)?)\\s*\\[[^\\]]*\\]`, 'g'), '$1$2');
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
export function reads(expression: string, script: string, held: ReadonlySet<string>): Set<string> {
  const derived = derivedValues(script);
  const own = ownFunctions(script);
  const found = new Set<string>();
  const seen = new Set<string>();
  const visit = (text: string): void => {
    const plain = unindexed(text, held);
    for (const name of [...valuesIn(plain), ...pathsIn(plain), ...callsIn(plain)]) {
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
export function writtenOnAChange(script: string, nodes: Nodes, held: ReadonlySet<string>): Set<string> {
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
  const writes = (name: string): RegExp => new RegExp(`(?<![\\w$.])${literally(name)}(?:\\.[\\w$]+|\\s*\\[[^\\]]*\\])*\\s*=(?![=>])`);
  return new Set([...held].filter((name) => texts.some((text) => writes(name).test(text))));
}

/** Whether the component `element` of the form at `file` marks one of its fields with its prop `prop`. */
function marksAField(element: Element, prop: string, follow: { file: string; imports: Record<string, string>; readFile: Reader }): boolean {
  const component = follow.imports[element.tag.replace(/(?:^|-)(\w)/g, (_, letter: string) => letter.toUpperCase())];
  const source = component && follow.readFile(join(dirname(follow.file), component));
  const child = source ? read(source) : undefined;
  if (!child) return false;
  const name = prop.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
  let marks = false;
  walk(child.nodes, (field) => {
    for (const shown of MARKS.map((mark) => bound(field, mark))) if (shown && new RegExp(`(?<![\\w$])(?:props\\.)?${name}\\b`).test(shown)) marks = true;
  });
  return marks;
}

/** What `element` paints a reason with: the bound text of each prop that paints one. */
function paintedBy(element: Element, follow: { file: string; imports: Record<string, string>; readFile: Reader }): string[] {
  const own = element.props.flatMap((p) => {
    const prop = p.type === DIRECTIVE && p.name === 'bind' ? p.arg?.content : undefined;
    return prop && OWN_REASON.test(prop) && marksAField(element, prop, follow) ? [bound(element, prop)] : [];
  });
  return [...PAINTS.map((prop) => bound(element, prop)), ...own].filter((shown): shown is string => shown !== undefined);
}

/** Each field of the form at `path` that paints a reason the form keeps in a ref no change takes away, as
 *  `<file>:<line>: …`. */
export function heldReasons(path: string, readFile: Reader): string[] {
  const whole = readWhole(path, readFile);
  if (!whole) return [];
  const { template, script } = whole;
  const held = keptRefs(path, script, readFile);
  if (held.size === 0) return [];
  const changed = writtenOnAChange(script, template.nodes, held);
  const live = new Set([...liveNames(template.nodes, script), ...changed]);
  const found: string[] = [];
  walk(template.nodes, (element) => {
    for (const shown of paintedBy(element, { file: path, imports: template.imports, readFile })) {
      const names = [...reads(shown, script, held)];
      const kept = names.filter((name) => held.has(name) && !changed.has(name));
      if (kept.length > 0 && !names.some((name) => live.has(name))) {
        found.push(`${path}:${element.loc.start.line}: <${element.tag}> paints ${shown} from ${kept.join(', ')}, ${WHY}`);
      }
    }
  });
  return found;
}

/** Every such field in the hub. */
export const heldReasonsInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => heldReasons(file, hubFile));
