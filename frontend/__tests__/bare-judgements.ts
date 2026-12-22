// What the guardrail over the windows' own judgements reads (frontend/form-modal-field-names.test.ts): a reason a FormModal
// window judges by itself before sending («Write a reason»), handed to FormModal as a notice of no field (`{ message }`
// without `fields`). Nothing then marks the field it is about, and it goes with a change of any other;
// `judged({ reason: … })` names that field, which paints the reason under itself until it is corrected. What is no
// judgement of what was typed (something that could not be read) is an InlineFeedback of the slot, not an `error`.
import { bound, derivedValues, hubFile, originOf, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';

const WHY = 'no field is marked with it, judged({ <field>: … }) names the one it is about';

/** Where each object literal of `text` that says a `message` and names no `fields` starts, and the literal. */
function bareNotices(text: string): { at: number; literal: string }[] {
  const found: { at: number; literal: string }[] = [];
  for (const match of text.matchAll(/\{\s*message\s*[:,}]/g)) {
    let depth = 0;
    let end = match.index;
    for (; end < text.length; end++) {
      if (text[end] === '{') depth++;
      else if (text[end] === '}' && --depth === 0) break;
    }
    const literal = text.slice(match.index, end + 1);
    if (!/\bfields\b/.test(literal)) found.push({ at: match.index, literal });
  }
  return found;
}

/** The message's translation key (`sale.void.reasonRequired`), or the literal when it says none. */
const keyOf = (literal: string): string => /\bt\(\s*['"`]([\w.]+)['"`]/.exec(literal)?.[1] ?? literal.replace(/\s+/g, ' ');

/** Where the statement at `from` ends: its `;` outside any bracket, the bracket that closes the block it is in, or
 *  the end of the script. */
function statementEnd(script: string, from: number): number {
  let depth = 0;
  for (let at = from; at < script.length; at++) {
    const char = script[at];
    if ('([{'.includes(char)) depth++;
    else if (')]}'.includes(char) && --depth < 0) return at;
    else if (char === ';' && depth === 0) return at;
  }
  return script.length;
}

/** The spans of `script` the refusal handed to FormModal comes from: the computed values on its way, and what the
 *  script writes into the refs it reads (`own.value = { … }`), up to the end of that statement. */
function spansOf(error: string, script: string): [number, number][] {
  const { origins, way } = originOf(error, script);
  const derived = derivedValues(script);
  const spans = [...way].flatMap((name): [number, number][] => {
    const value = derived.get(name);
    return value ? [[value.start, value.end]] : [];
  });
  for (const origin of origins) {
    const name = origin.replace(/[.$]/g, '\\$&');
    for (const write of script.matchAll(new RegExp(`(?<![\\w$.])${name}\\.value\\s*=(?!=)`, 'g'))) {
      spans.push([write.index, statementEnd(script, write.index)]);
    }
  }
  return spans;
}

/** Each reason the window at `path` judges by itself and hands FormModal as a notice of no field, as `<file>:<line>: …`. */
export function bareJudgements(path: string, readFile: Reader): string[] {
  const whole = readWhole(path, readFile);
  if (!whole) return [];
  const { template, script } = whole;
  // Where each block starts in `script`, to tell the line of what is found in it.
  const starts = template.scripts.map((_, at) => template.scripts.slice(0, at).reduce((length, block) => length + block.content.length + 1, 0));
  const lineAt = (at: number): number => {
    const block = starts.findLastIndex((start) => start <= at);
    return template.scripts[block].line + script.slice(starts[block], at).split('\n').length - 1;
  };
  const say = (line: number, literal: string): string => `${path}:${line}: hands FormModal its own reason ${keyOf(literal)} as a notice of no field: ${WHY}`;
  const found = new Set<string>();
  walk(template.nodes, (element) => {
    const error = element.tag === 'FormModal' || element.tag === 'form-modal' ? bound(element, 'error') : undefined;
    if (!error) return;
    for (const { literal } of bareNotices(error)) found.add(say(element.loc.start.line, literal));
    const spans = spansOf(error, script);
    for (const { at, literal } of bareNotices(script)) {
      if (spans.some(([start, end]) => at >= start && at < end)) found.add(say(lineAt(at), literal));
    }
  });
  return [...found];
}

/** Every such reason in the hub's windows. */
export const bareJudgementsInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => bareJudgements(file, hubFile));
