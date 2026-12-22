// What the guardrail over the codes inside a sentence reads: a value of the server that is a code («errors»,
// «INVALID_FORMAT») handed as it came to a translated sentence, which then reads «Mensaje (errors)» with the Hub in
// Spanish. A code is known by the name of the datum that holds it. Words are no code: an error or a refusal's `message`
// reaches the screen already said by the server in the reader's language, and Meta's are quoted as Meta's.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { frontendFiles, HUB_DIR } from './frontend-files';

/** The names of the data that hold a code: `kind`, `row.status`, `message.last_message_kind`, `row.rejected_reason`. */
const CODE = /^(?:(?:\w+_)?(?:kind|type|status|state|detail)|rejected_reason)$/;

const WHY = "say it in the reader's language, and one the screen does not know with a sentence of its own";

/** Where the bracket opened at `from` closes, its strings skipped. */
function closing(text: string, from: number): number {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    const char = text[at];
    if (`'"\``.includes(char)) {
      for (at++; at < text.length && text[at] !== char; at++) if (text[at] === '\\') at++;
    } else if ('([{'.includes(char)) depth++;
    else if (')]}'.includes(char) && --depth === 0) return at;
  }
  return text.length;
}

/** What is between the commas of `list` that are inside no bracket and no string. */
function parts(list: string): string[] {
  const found: string[] = [];
  let start = 0;
  for (let at = 0; at < list.length; at++) {
    if (list[at] === ',') {
      found.push(list.slice(start, at));
      start = at + 1;
    } else if (`'"\`([{`.includes(list[at])) at = `([{`.includes(list[at]) ? closing(list, at) : list.indexOf(list[at], at + 1);
    if (at < 0) break;
  }
  return [...found, list.slice(start)].map((part) => part.trim()).filter(Boolean);
}

/** The name of the datum `value` reads as it is (`String(row?.status ?? '')` is `status`), or nothing when it is made. */
function datumOf(value: string): string | undefined {
  const bare = value
    .replace(/^String\((.*)\)$/s, '$1')
    .replace(/\s*(?:\?\?|\|\|).*$/s, '')
    .replace(/!/g, '')
    .replace(/\.value$/, '');
  return /^\w+(?:\??\.\w+)*$/.test(bare) ? bare.split('.').at(-1) : undefined;
}

/** The status another system answered with, said beside its `host`: a number (404), no code in English. */
const isHttpStatus = (datum: string, names: readonly string[]): boolean => datum === 'status' && names.includes('host');

/** Whether the last value `name` was given in `before` is made (`t(…)`, `word(row.kind)`) and not read as it came. */
function saidInWords(name: string, before: string): boolean {
  const last = [...before.matchAll(new RegExp(`\\b${name}\\??\\s*(=(?![=>])|:)\\s*([^\\n;]*)`, 'g'))].at(-1);
  return last?.[1] === '=' && /\(/.test(last[2]) && !datumOf(last[2].trim());
}

/** Each code of the server the file at `path` puts into a translated sentence, as `<file>:<line>: …`. */
export function codesInSentences(path: string, text: string): string[] {
  const found: string[] = [];
  for (const call of text.matchAll(/(?<![\w])\$?t\(/g)) {
    const open = call.index + call[0].length - 1;
    const named = parts(text.slice(open + 1, closing(text, open))).slice(1).find((argument) => argument.startsWith('{'));
    const entries = named ? parts(named.slice(1, -1)) : [];
    const names = entries.map((entry) => entry.split(':')[0].trim());
    for (const entry of entries) {
      const [, name, value = name] = /^(\w+)(?:\s*:\s*(.*))?$/s.exec(entry) ?? [];
      const datum = value && datumOf(value);
      if (!datum || !CODE.test(datum) || isHttpStatus(datum, names) || (datum === value && saidInWords(value, text.slice(0, call.index)))) continue;
      const line = text.slice(0, call.index).split('\n').length;
      found.push(`${path}:${line}: puts ${value} as it comes from the server into the {${name}} of a translated sentence: ${WHY}`);
    }
  }
  return found;
}

/** Every such code in the hub's screens. */
export const codesInTheHub = (): string[] =>
  frontendFiles()
    .filter((file) => /\.(?:ts|vue)$/.test(file) && !/\.test\.ts$|\/__tests__\//.test(file))
    .flatMap((file) => codesInSentences(file, readFileSync(join(HUB_DIR, file), 'utf8')));
