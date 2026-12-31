// What the guardrail over the answer to a press reads (frontend/unseen-answers.test.ts): the button may be far from where
// the page says why it did nothing, so whatever says it is brought into view. A FormModal does it by itself. Elsewhere, a
// form's refusal does it once it knows where the form is (`useFormRefusal`, or `useRefusal` with `inView`), and a notice
// that answers a tap says so (`<InlineFeedback answers>`), be it a refusal or a warning over what went through.
import { dirname, join } from 'node:path';

import { bound, hubFile, ownFunctions, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';
import { declaredProps, isNotice, namesSaidBy, reasonsAt, whileItHasSomethingToSay } from './held-notices';
import { CHANGES, reads } from './held-reasons';
import { keptRefs } from './kept-refs';
import { argumentsOf } from './refusal-sinks';

type Element = Parameters<typeof bound>[0];
type Nodes = Element['children'];
type Prop = Element['props'][number];
type Attribute = Exclude<Prop, Extract<Prop, { arg?: unknown }>>;

/** `element`'s plain attribute `name` (`ref="x"`, `data-testid="y"`). */
const attribute = (element: Element, name: string): string | undefined =>
  element.props.flatMap((p) => (p.type === 6 && p.name === name ? [(p as Attribute).value?.content ?? ''] : []))[0];

const has = (element: Element, name: string): boolean =>
  element.props.some((p) => ('arg' in p && p.name === 'bind' ? p.arg?.content === name : p.name === name));

/** Whether each refusal `script` reads knows where its form is. */
function knowsItsForm(script: string): boolean {
  const bare = [...script.matchAll(/\buseRefusal\(/g)].filter((call) => !/\binView\b/.test(argumentsOf(script, call.index + call[0].length).map(({ text }) => text).join(', ')));
  return bare.length === 0 && /\buse(?:Form)?Refusal\(/.test(script);
}

const marksFields = (script: string): boolean => /\buseRefusal\(/.test(script) && /\b(?:fieldErrors|sayItAllAgain)\b/.test(script);

/** Whether a press that `stops()` for a missing field is followed by something that brings the mark into view. */
const showsWhatIsMissing = (script: string): boolean =>
  /\bbringMarkIntoView\(/.test(script) || (/\bsayItAllAgain\(\)/.test(script) && knowsItsForm(script));

/** The ref one notice says each press with (`:tone="result.tone"`): one notice for the success and the refusal. The
 *  page sets a ref when something is pressed, whichever function writes it; a tone it works out from what it read (a
 *  `computed`) answers no press. */
function pressOutcome(element: Element, script: string): string | undefined {
  const name = /^([\w$]+)\??\.tone$/.exec(bound(element, 'tone') ?? '')?.[1];
  return name && new RegExp(String.raw`\bconst ${name} = (?:shallowRef|ref)\b`).test(script) ? name : undefined;
}

/** The ref a warning is painted for in a component that runs commands: it went through, but not all of it (its paper did
 *  not print). */
function pressWarning(element: Element, script: string): string | undefined {
  const isWarning = element.props.some((p) => p.name === 'tone' && 'value' in p && p.value?.content === 'warning');
  const when = element.props.flatMap((p) => ('exp' in p && p.name === 'if' ? [p.exp?.content ?? ''] : []))[0] ?? '';
  const kept = /^[\w$]+$/.test(when) && new RegExp(String.raw`\bconst ${when} = (?:shallowRef|ref)\b`).test(script);
  return isWarning && kept && /\buseCommand\(/.test(script) ? when : undefined;
}

/** The events that are no press: a field's change, the window's own life, scrolling, the pointer passing by. */
const NOT_A_PRESS =
  /^(?:ion-?(?:focus|blur|scroll\w*|infinite|refresh|item-?reorder|breakpoint-?did-?change)|focus|blur|scroll|key\w*|pointer\w*|mouse\w*|touch\w*|load|error|(?:did|will)-?\w+|\w+-?(?:present|dismiss))$/i;
/** The windows and sheets: what opens in one comes into view with it. */
const WINDOWS = new Set(['FormModal', 'ion-modal', 'IonModal', 'PosSheet', 'SheetModal', 'PaperModal', 'ConfirmDialog', 'ion-popover', 'ion-action-sheet']);
/** What brings something into view: the platform's helpers, a composable of an app's own (`useChosenInView`) or a focus. */
const BRINGS = /IntoView\b|InView\b|\bsetFocus\(|\.focus\(/;
const FIELDS = new Set(['ion-input', 'ion-textarea', 'ion-select', 'input', 'textarea', 'select']);
const IDENTIFIER = /(?<![\w$.])[A-Za-z_$][\w$]*/g;

interface Press {
  /** The element the press is bound on, and the ones that hold it, outermost first. */
  on: Element;
  holders: readonly Element[];
  /** What runs: the handler, with the script's own functions it reaches. */
  runs: string;
  /** What it writes (`writtenBy`). */
  writes: ReadonlySet<string>;
}

/** `text` with the bodies of the script's own functions it reaches. */
function reached(text: string, own: ReadonlyMap<string, string>, seen = new Set<string>()): string {
  const more = [...text.matchAll(IDENTIFIER)].flatMap(([name]) => {
    const body = own.get(name);
    if (body === undefined || seen.has(name)) return [];
    seen.add(name);
    return [reached(body, own, seen)];
  });
  return [text, ...more].join('\n');
}

function walkWithHolder(nodes: Nodes, visit: (element: Element, holders: readonly Element[]) => void, holders: readonly Element[] = []): void {
  for (const node of nodes) {
    if (node.type !== 1) continue;
    const element = node as Element;
    visit(element, holders);
    walkWithHolder(element.children, visit, [...holders, element]);
  }
}

/** Every press of the template (a click, a submit, an event of a component of its own), what it runs and writes. */
function pressesOf({ path, nodes, script, readFile }: Component): Press[] {
  const own = ownFunctions(script);
  const kept = keptRefs(path, script, readFile);
  const found: Press[] = [];
  walkWithHolder(nodes, (element, holders) => {
    for (const p of element.props) {
      if (!('arg' in p) || p.name !== 'on' || !p.exp?.content) continue;
      const event = p.arg?.content ?? '';
      if (CHANGES.test(event) || NOT_A_PRESS.test(event)) continue;
      const runs = reached(p.exp.content, own);
      found.push({ on: element, holders, runs, writes: writtenBy(runs, kept) });
    }
  });
  return found;
}

/** Each name given a value with `operator` (`sent.value =`, `editing =`, `rows.value[0].done =`): not a declaration, nor
 *  the type a declaration writes before its value (`names: string[] = []`), nor the default of a parameter. */
const assignments = (operator: string): RegExp =>
  new RegExp(String.raw`(?<![\w$.]|(?:const|let|var)\s+|:\s*|[(,]\s*)([A-Za-z_$][\w$]*)(?:\.value)?(?:\??\.[\w$]+|\[[^\]]*\])*\s*` + operator, 'g');

/** What `runs` writes: the refs it assigns (`sent.value = …`, `editing = course`), the commands it runs (`mark.run(…)`),
 *  whose error and answer it writes, and, when it calls a function of what a composable of the hub handed back
 *  (`photo.save(saved)`), the refs of `kept` that composable keeps (`photo.failure`). */
function writtenBy(runs: string, kept: ReadonlySet<string>): Set<string> {
  const assigned = [...runs.matchAll(assignments(String.raw`(?:=(?![=>])|\+\+|--|[-+*/]=)`))].filter((match) => !EMPTY.test(runs.slice(match.index + match[0].length)));
  const commands = [...runs.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\.(?:run|mutate)\(/g)];
  const called = new Set([...runs.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\.(?!run\(|mutate\()[\w$]+\(/g)].map(([, name]) => name));
  return new Set([
    ...assigned.map(([, name]) => name),
    ...commands.flatMap(([, name]) => [`${name}.error`, `${name}.data`]),
    ...[...kept].filter((name) => called.has(name.split('.')[0]) && name.includes('.')),
  ]);
}

const touches = (names: ReadonlySet<string>, written: ReadonlySet<string>): string[] => [...names].filter((name) => written.has(name));

/** A value that empties a notice: what a watch writes when what it was about changes. */
const EMPTY = /^\s*(?:''|""|null|undefined|false|0|\[\]|\{\})\s*(?:[;,)}\n]|$)/;

/** The refs that follow what the person types: bound with `v-model`, or given a value by a field's change or by a watch. */
function typedNames(nodes: Nodes, script: string): Set<string> {
  const own = ownFunctions(script);
  const texts = [...script.matchAll(/\bwatch(?:Effect)?\s*\(/g)].map((call) => argumentsOf(script, call.index + call[0].length).map(({ text }) => reached(text, own)).join('\n'));
  const typed = new Set<string>();
  walk(nodes, (element) => {
    for (const p of element.props) {
      if (!('arg' in p)) continue;
      if (p.name === 'model') typed.add(/^\s*([\w$]+)/.exec(p.exp?.content ?? '')?.[1] ?? '');
      if (p.name === 'on' && CHANGES.test(p.arg?.content ?? '')) texts.push(reached(p.exp?.content ?? '', own));
    }
  });
  for (const text of texts) {
    for (const match of text.matchAll(assignments('=(?![=>])'))) {
      if (!EMPTY.test(text.slice(match.index + match[0].length))) typed.add(match[1]);
    }
  }
  return typed;
}

/** What only a press writes: not what follows what the person types, which a notice would chase key by key. */
function onlyPressed(nodes: Nodes, script: string, presses: readonly Press[]): Set<string> {
  const typed = typedNames(nodes, script);
  return new Set(presses.flatMap((press) => [...press.writes]).filter((name) => !typed.has(name)));
}

/** Whether the script brings `element` into view itself, by its template ref (`ref="nothingNotice"`). */
function broughtByItsRef(element: Element, script: string): boolean {
  const name = attribute(element, 'ref');
  return !!name && script.split('\n').some((line) => new RegExp(String.raw`(?<![\w$])${name}\b`).test(line) && BRINGS.test(line));
}

/** A component of the hub as the guard reads it: its file, its template, its script and the components it imports. */
interface Component {
  path: string;
  nodes: Nodes;
  script: string;
  imports: Record<string, string>;
  readFile: Reader;
}

/** Whether `element` is a notice that does not come into view by itself. */
const staysWhereItIs = (element: Element, script: string): boolean =>
  element.tag === 'InlineFeedback' && !has(element, 'answers') && !broughtByItsRef(element, script);

/** The names a notice of the page paints from: what it says and shows up for, or, for a component of the page's own that
 *  is a notice (`<ImageNotSaved :failure="photo.failure.value">`, whose template is one), what the page hands each prop
 *  that notice shows up for or says, when it stays where it is. */
function paintedFrom(element: Element, { path, script, imports, readFile }: Component): Set<string> {
  if (staysWhereItIs(element, script)) return new Set([...namesSaidBy(element, script), ...reads(bound(element, 'tone') ?? '', script, new Set())]);
  const component = imports[element.tag];
  const child = component && !has(element, 'answers') ? readWhole(join(dirname(path), component), readFile) : undefined;
  if (!child) return new Set();
  const props = new Set(declaredProps(child.script));
  const shown = new Set<string>();
  walkWithHolder(child.template.nodes, (inside, holders) => {
    if (holders.length > 0 || !staysWhereItIs(inside, child.script)) return;
    for (const name of namesSaidBy(inside, child.script)) if (props.has(name.replace(/^props\./, ''))) shown.add(name.replace(/^props\./, ''));
  });
  const handed = [...shown].map((prop) => bound(element, prop.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)) ?? '');
  return reads(handed.join(' ; '), script, new Set());
}

/** The notices a press away from them writes that do not come into view by themselves, by the names they are painted
 *  from. */
function pressedNotices(page: Component, presses: readonly Press[]): string[] {
  const written = onlyPressed(page.nodes, page.script, presses);
  const found: string[] = [];
  walkWithHolder(page.nodes, (element, holders) => {
    const names = paintedFrom(element, page);
    if (names.size === 0) return;
    const away = presses.filter((press) => !beside(press, element, holders));
    const said = touches(names, new Set(away.flatMap((press) => [...press.writes]).filter((name) => written.has(name))));
    if (said.length > 0 && !(whileItHasSomethingToSay(names) && knowsItsForm(page.script))) found.push(said.join(', '));
  });
  return found;
}

const isForm = (element: Element): boolean => {
  if (/^[A-Z]\w*Form$/.test(element.tag)) return true;
  let fields = false;
  walk(element.children, (inside) => (fields ||= FIELDS.has(inside.tag)));
  return fields && element.props.some((p) => 'arg' in p && (p.name === 'if' || p.name === 'show'));
};

/** Whether `runs` gives `name` something to show (`editing = course`), not just a switch (`editing = true`). */
const handsARecord = (runs: string, name: string): boolean =>
  [...runs.matchAll(assignments('=(?![=>])'))].some((match) => match[1] === name && !/^\s*(?:true|false|null|undefined)\b/.test(runs.slice(match.index + match[0].length)));

/** What decides what `element` shows: its condition and what it is handed. */
const shownBy = (element: Element): string =>
  element.props.flatMap((p) => ('arg' in p && ['if', 'else-if', 'show', 'bind'].includes(p.name) ? [p.exp?.content ?? ''] : [])).join(' ; ');

/** Whether what a press shows (a form, a notice) is next to its button: in it, around it, among the button's siblings, or
 *  in the same row of a list. The main button of a window is at its foot, away from what the window holds. */
function beside(press: Press, shown: Element, holders: readonly Element[]): boolean {
  if (press.on === shown || press.holders.includes(shown)) return true;
  if (holders.includes(press.on)) return !WINDOWS.has(press.on.tag);
  if (swaps(shown, press, holders)) return true;
  const shared = holders.filter((holder) => press.holders.includes(holder));
  const nearest = shared.at(-1);
  return nearest !== undefined && (nearest === press.holders.at(-1) || shared.some((holder) => holder.props.some((p) => 'arg' in p && p.name === 'for')));
}

const branch = (element: Element): string | undefined =>
  element.props.flatMap((p) => ('arg' in p && ['if', 'else-if', 'else'].includes(p.name) ? [p.name] : []))[0];

/** Whether `shown` and the block the press is in are two branches of one `v-if`: it opens where the button was. */
function swaps(shown: Element, press: Press, holders: readonly Element[]): boolean {
  const parent = holders.at(-1);
  if (!parent || !branch(shown)) return false;
  const chains: Element[][] = [];
  for (const node of parent.children) {
    if (node.type !== 1) continue;
    const kind = branch(node as Element);
    if (kind === 'if') chains.push([node as Element]);
    else if (kind && chains.length > 0) chains.at(-1)?.push(node as Element);
  }
  const chain = chains.find((one) => one.includes(shown)) ?? [];
  return chain.some((other) => other !== shown && (other === press.on || press.holders.includes(other)));
}

/** A form by its component, or by its tag and test id. */
function nameOf(element: Element): string {
  const testid = attribute(element, 'data-testid');
  return /^[A-Z]/.test(element.tag) || !testid ? element.tag : `${element.tag}[${testid}]`;
}


/** The forms a press opens or fills away from its button, which nothing brings into view. */
function pressedForms({ path, nodes, script, imports, readFile }: Component, presses: readonly Press[]): string[] {
  const written = onlyPressed(nodes, script, presses);
  const found = new Set<string>();
  walkWithHolder(nodes, (element, holders) => {
    if (WINDOWS.has(element.tag) || holders.some((holder) => WINDOWS.has(holder.tag)) || !isForm(element)) return;
    const names = reads(shownBy(element), script, new Set());
    const revealed = element.props.some((p) => 'arg' in p && ['if', 'else-if', 'show'].includes(p.name));
    const component = imports[element.tag];
    const own = component ? readFile(join(dirname(path), component)) : undefined;
    for (const press of presses) {
      if (beside(press, element, holders) || BRINGS.test(press.runs) || BRINGS.test(own ?? '')) continue;
      const handed = touches(names, press.writes).filter((name) => written.has(name) && (revealed || handsARecord(press.runs, name)));
      if (handed.length > 0) found.add(nameOf(element));
    }
  });
  return [...found];
}

/** Each answer of the component at `path` that may stay out of view, as `<file>#<what says it>`. */
export function unseenAnswers(path: string, readFile: Reader): string[] {
  const whole = readWhole(path, readFile);
  if (!whole) return [];
  const { template, script } = whole;
  const inWindows = new Set<Element>();
  walk(template.nodes, (element) => {
    if (element.tag === 'FormModal') walk(element.children, (inside) => inWindows.add(inside));
  });
  const reasons = reasonsAt(path, script, readFile);
  const found = new Set<string>();
  walk(template.nodes, (element) => {
    if (element.tag !== 'InlineFeedback' || inWindows.has(element) || has(element, 'answers')) return;
    const outcome = pressOutcome(element, script) ?? pressWarning(element, script);
    if (outcome) found.add(outcome);
    if (!isNotice(element)) return;
    const names = namesSaidBy(element, script);
    const said = [...reasons].filter((name) => names.has(name));
    if (said.length > 0 && !(whileItHasSomethingToSay(names) && knowsItsForm(script))) found.add(said.join(', '));
  });
  const page = { path, nodes: template.nodes, script, imports: template.imports, readFile };
  const presses = pressesOf(page);
  for (const said of pressedNotices(page, presses)) found.add(said);
  for (const form of pressedForms(page, presses)) found.add(form);
  if (marksFields(script) && !knowsItsForm(script)) found.add('useRefusal');
  if (/\buseMissingFields\(/.test(script) && !showsWhatIsMissing(script)) found.add('useMissingFields');
  return [...found].map((what) => `${path}#${what}`);
}

/** Every such answer in the hub. */
export const unseenAnswersInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => unseenAnswers(file, hubFile));
