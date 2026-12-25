// What the guardrail over the answer to a press reads (frontend/unseen-answers.test.ts): the button may be far from where
// the page says why it did nothing, so whatever says it is brought into view. A FormModal does it by itself. Elsewhere, a
// form's refusal does it once it knows where the form is (`useFormRefusal`, or `useRefusal` with `inView`), and a notice
// that answers a tap says so (`<InlineFeedback answers>`), be it a refusal or a warning over what went through.
import { bound, hubFile, readWhole, type Reader, SOURCES, walk } from './form-modal-field-names';
import { isNotice, namesSaidBy, reasonsAt, whileItHasSomethingToSay } from './held-notices';
import { argumentsOf } from './refusal-sinks';

type Element = Parameters<typeof bound>[0];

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
  if (marksFields(script) && !knowsItsForm(script)) found.add('useRefusal');
  if (/\buseMissingFields\(/.test(script) && !showsWhatIsMissing(script)) found.add('useMissingFields');
  return [...found].map((what) => `${path}#${what}`);
}

/** Every such answer in the hub. */
export const unseenAnswersInTheHub = (): string[] => [...SOURCES.keys()].flatMap((file) => unseenAnswers(file, hubFile));
