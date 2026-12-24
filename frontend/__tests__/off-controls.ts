// What the guardrail over the controls that go grey reads (frontend/off-controls.test.ts): the choices of a form that
// are off (a select or one of its options, a segment, a radio, a checkbox, a switch) and the row actions that are off
// (`disabled` in an action of a table's rows), each as `<file>#<what turns it off>` with what its names work out. A
// choice whose helper text is worked out from the same condition says why while it is off, and is left.
import { bound, readWhole, type Reader, walk } from './form-modal-field-names';
import { inFull, onlyRuns, uncommented } from './held-by';

const CHOICES = new Set(['ion-select', 'ion-select-option', 'ion-segment-button', 'ion-radio', 'ion-checkbox', 'ion-toggle']);

const squeeze = (text: string): string => text.replace(/\s+/g, ' ').trim();

const entries = (file: string, script: string, held: readonly string[]): string[] =>
  [...new Set(held.filter((why) => why && !onlyRuns(why, script)).map((why) => `${file}#${inFull(why, script)}`))];

const LANGUAGE = new Set(['undefined', 'null', 'true', 'false']);

/** The names and the paths an expression reads, outside its texts and the language's own words: `!data.live_allowed` →
 *  `data.live_allowed`. */
const paths = (text: string): string[] =>
  [...text.replace(/'[^']*'/g, "''").matchAll(/(?<![\w$.])[A-Za-z_$][\w$.]*/g)].map((m) => m[0]).filter((path) => !LANGUAGE.has(path));

/** Whether the helper text `said` is worked out from what the condition `held` reads: `fixed ? $t('…') : undefined`. */
const saysWhy = (held: string, said: string | undefined): boolean => said !== undefined && paths(held).some((path) => paths(said).includes(path));

/** Every choice of a form at `file` that is off for more than something running, without saying why. */
export function offChoices(file: string, readFile: Reader): string[] {
  const whole = readWhole(file, readFile);
  if (!whole) return [];
  const held: string[] = [];
  walk(whole.template.nodes, (element) => {
    const why = CHOICES.has(element.tag) ? bound(element, 'disabled') : undefined;
    if (why && !saysWhy(why, bound(element, 'helper-text'))) held.push(why);
  });
  return entries(file, whole.script, held);
}

/** The expression that starts at `at` in `code`, up to the comma or the bracket that closes what holds it. */
function expressionAt(code: string, at: number): string {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if ('({['.includes(code[i])) depth++;
    else if (')}]'.includes(code[i]) && --depth < 0) return code.slice(at, i);
    else if ((code[i] === ',' || code[i] === ';') && depth === 0) return code.slice(at, i);
  }
  return code.slice(at);
}

/** A row action's `disabled` that is not a type nor a plain `true` or `false`: `disabled: (row) => !row.is_active`. */
const DISABLED = /(?<![\w$-])disabled\??:\s*(?:\([^)]*\)\s*=>\s*)?/g;
const NOT_A_CONDITION = /^(?:boolean|true|false)\b/;

/** Every row action in the script `code` of `file` that is off for more than something running. */
export function offActions(file: string, code: string): string[] {
  const plain = uncommented(code);
  const held = [...plain.matchAll(DISABLED)]
    .map((match) => squeeze(expressionAt(plain, match.index + match[0].length)))
    .filter((why) => !NOT_A_CONDITION.test(why));
  return entries(file, code, held);
}
