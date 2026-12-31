// What the guardrail over how a screen says it loads reads (frontend/live-loading.test.ts): every state a file compares
// with `loading`. A live read says it loads by its `pending`, never by its `status`: without the connection a search not
// read yet leaves `status` at `reconnecting`, and a screen asking `status === 'loading'` would say there is nothing.
import { uncommented } from './held-by';

const OPERAND = String.raw`[A-Za-z_$][\w$]*(?:\??\.[A-Za-z_$][\w$]*)*`;
const LOADING = String.raw`(?:'loading'|"loading")`;
const COMPARED = new RegExp(
  String.raw`(?<![\w$.])(${OPERAND})\s*[!=]==?\s*${LOADING}|${LOADING}\s*[!=]==?\s*(${OPERAND})|\bcase\s+${LOADING}\s*:`,
  'g',
);

const withoutComments = (code: string): string => uncommented(code.replace(/<!--[\s\S]*?-->/g, ' '));

/** The names the file keeps a state of its own in: `const status = ref<…>(…)` or `shallowRef`. */
function ownStates(code: string): Set<string> {
  return new Set([...code.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*(?:shallowRef|ref)\b/g)].map((match) => match[1]));
}

/** Every state `file` compares with `loading`, as `<file>#<what is compared>`, once each, in the order they are met. */
export function loadingByState(file: string, code: string): string[] {
  const plain = withoutComments(code);
  const own = ownStates(plain);
  const found = [...plain.matchAll(COMPARED)].map((match) => match[1] ?? match[2] ?? "case 'loading'");
  return [...new Set(found.filter((operand) => !own.has(operand.split(/\??\./)[0])))].map((operand) => `${file}#${operand}`);
}
