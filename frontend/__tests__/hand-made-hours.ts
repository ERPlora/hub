// What the guardrail over the hours written by hand reads: a screen (`.vue`) that builds a time of the clock out of its
// numbers (`${String(hour).padStart(2, '0')}:00`) and paints it as it is, which reads «04:00» to a reader in English
// beside screens that say «4:00 AM». Such a time is right as the value of a field or of the API; painted, it goes
// through `formatTimeOfDay` of @erplora/ui, which writes it in the reader's language. The hours a translation carries
// are judged by `tests/test_guardrails_clock_in_translations.py`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { frontendFiles, HUB_DIR } from './frontend-files';

/** A template literal that writes a time out of its parts: `${hour}:00`, `${hours}:${minutes}`. */
const HAND_MADE = /`[^`]*\$\{[^`]*\}:(?:\$\{|\d{2})[^`]*`/;
const DECLARED = /\b(?:const|let)\s+(\w+)\s*=/g;
const SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
/** A `v-for` and the name of what it walks: `hour in HOURS`, `(slot, index) of SLOTS`. */
const WALKS = /v-for="\s*\(?\s*(\w+)[^"]*?\s(?:in|of)\s+(\w+)\s*"/g;
/** A name painted as it is. */
const PAINTED = /\{\{\s*(\w+)\s*\}\}/g;

const WHY = "an hour written by hand: write it with formatTimeOfDay in the reader's language";

/** Where the string opened at `from` closes. */
function stringEnd(text: string, from: number): number {
  for (let at = from + 1; at < text.length; at++) {
    if (text[at] === '\\') at++;
    else if (text[at] === text[from]) return at;
  }
  return text.length;
}

/** What a declaration gives its name, from `from` to its `;` outside every bracket and string. */
function initializer(script: string, from: number): string {
  let depth = 0;
  for (let at = from; at < script.length; at++) {
    const char = script[at];
    if (`'"\``.includes(char)) at = stringEnd(script, at);
    else if ('([{'.includes(char)) depth++;
    else if (')]}'.includes(char)) depth--;
    else if (char === ';' && depth === 0) return script.slice(from, at);
  }
  return script.slice(from);
}

/** The names the script gives an hour written by hand, and the names its `v-for`s walk such hours by. */
function handMadeNames(source: string): Set<string> {
  const names = new Set<string>();
  for (const [, script] of source.matchAll(SCRIPT)) {
    for (const declared of script.matchAll(DECLARED)) {
      if (HAND_MADE.test(initializer(script, declared.index + declared[0].length))) names.add(declared[1]);
    }
  }
  for (const [, alias, walked] of source.matchAll(WALKS)) if (names.has(walked)) names.add(alias);
  return names;
}

/** Each hour written by hand that the screen `path` (its text, `source`) paints as it is. */
export function handMadeHours(path: string, source: string): string[] {
  const names = handMadeNames(source);
  const template = source.indexOf('<template');
  if (!names.size || template < 0) return [];
  return [...source.matchAll(PAINTED)]
    .filter((painted) => painted.index > template && names.has(painted[1]))
    .map((painted) => `${path}:${source.slice(0, painted.index).split('\n').length}: paints ${painted[1]}, ${WHY}`);
}

/** Each hour written by hand that a screen of the hub paints as it is. */
export function handMadeHoursInTheHub(): string[] {
  return frontendFiles()
    .filter((file) => file.endsWith('.vue'))
    .flatMap((file) => handMadeHours(file, readFileSync(join(HUB_DIR, file), 'utf8')));
}
