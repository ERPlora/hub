// What turns a button off, as the guardrail over the main buttons reads it (silent-buttons.ts): the expression in the
// template and, after it, what each name of the script it is made of works out, so that a condition added inside a
// `computed` reads as another reason.

/** Where the bracket opened at `at` closes, or the end of `text`. */
function closes(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if ('({['.includes(text[i])) depth++;
    else if (')}]'.includes(text[i]) && --depth === 0) return i;
  }
  return text.length;
}

const squeeze = (text: string): string => text.replace(/\s+/g, ' ').trim();
export const uncommented = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\s)\/\/.*$/gm, '$1');

/** What the script's `name` works out: the body of its `computed` or of its function. A ref, a prop or what a module
 *  hands back is state, and stays by its name. */
function workedOut(script: string, name: string): string | undefined {
  const made = new RegExp(`\\bconst ${name}\\b[^=\\n]*=\\s*computed\\b[^(]*\\(`).exec(script);
  if (made) {
    const open = made.index + made[0].length - 1;
    return squeeze(script.slice(open + 1, closes(script, open)).replace(/^\s*\(\)\s*(?::[^=]+)?=>/, '').replace(/,\s*$/, ''));
  }
  const written = new RegExp(`\\bfunction ${name}\\s*\\(`).exec(script);
  if (written) {
    const open = script.indexOf('{', closes(script, written.index + written[0].length - 1));
    return squeeze(script.slice(open + 1, closes(script, open)));
  }
  const arrow = new RegExp(`\\bconst ${name}\\s*=\\s*\\([^)]*\\)[^=\\n]*=>([^;]*);`).exec(script);
  return arrow ? squeeze(arrow[1]) : undefined;
}

const names = (text: string): string[] =>
  [...text.replace(/'[^']*'/g, "''").matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)].map((match) => match[0]);

/** Each name `held` is made of, directly or through another, with what it works out, in the order they are met. */
export function reasonsIn(held: string, script: string): Map<string, string> {
  const plain = uncommented(script);
  const found = new Map<string, string>();
  const queue = names(held);
  for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
    const body = found.has(name) ? undefined : workedOut(plain, name);
    if (body === undefined) continue;
    found.set(name, body);
    queue.push(...names(body));
  }
  return found;
}

/** `held` with what its names work out: `!ready · ready: named.value && read.value`. */
export const inFull = (held: string, script: string): string =>
  [squeeze(held), ...[...reasonsIn(held, script)].map(([name, body]) => `${name}: ${body}`)].join(' · ');

/** What may hold any button back while something runs; it shows its own spinner. */
const RUNNING = /^[\w.]*\b(?:pending|busy|saving|sending|creating|reading|issuing|printing|booking|uploading)(?:\.value)?$/;

/** Whether `held` is only something running: its names say so, and what they work out too. */
export function onlyRuns(held: string, script: string): boolean {
  const parts = (text: string): string[] => text.split('||').map((part) => part.trim()).filter(Boolean);
  const runs = (part: string, seen: readonly string[]): boolean => {
    if (!RUNNING.test(part)) return false;
    const name = /^\w+/.exec(part)?.[0] ?? '';
    const body = seen.includes(name) ? undefined : workedOut(uncommented(script), name);
    return body === undefined || parts(body).every((inner) => runs(inner, [...seen, name]));
  };
  return parts(held).every((part) => runs(part, []));
}

const LANGUAGE = new Set(['undefined', 'null', 'true', 'false']);

/** The names and the paths an expression reads, outside its texts and the language's own words: `!data.live_allowed` →
 *  `data.live_allowed`. */
const paths = (text: string): string[] =>
  [...text.replace(/'[^']*'/g, "''").matchAll(/(?<![\w$.])[A-Za-z_$][\w$.]*/g)].map((m) => m[0]).filter((path) => !LANGUAGE.has(path));

/** Whether the text `said` is worked out from what the condition `held` reads: `fixed ? $t('…') : undefined`. */
export const saysWhy = (held: string, said: string | undefined): boolean => said !== undefined && paths(held).some((path) => paths(said).includes(path));
