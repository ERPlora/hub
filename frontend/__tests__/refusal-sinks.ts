// Where a form that is no FormModal window hands a command's refusal to the piece of @erplora/ui that takes a field's
// reason away once it is corrected: `useRefusal(<refusal>)` and `useFormRefusal(<form>, <refusal>)`. What reaches it
// is shaped for it, as what reaches FormModal's `:error`; what is painted from the refusal anywhere else stays.

/** A refusal handed to that piece: the text of the argument and where it sits in its script. */
export interface Sink {
  text: string;
  start: number;
  end: number;
}

/** The arguments of the call whose `(` is just before `from`, split at its own commas, with where each sits. */
export function argumentsOf(text: string, from: number): Sink[] {
  const found: Sink[] = [];
  let depth = 0;
  let start = from;
  const take = (end: number): void => {
    const raw = text.slice(start, end);
    if (raw.trim()) found.push({ text: raw.trim(), start, end });
    start = end + 1;
  };
  for (let at = from; at < text.length; at++) {
    const char = text[at];
    if ('([{'.includes(char)) depth++;
    else if (')]}'.includes(char) && depth-- === 0) {
      take(at);
      return found;
    } else if (char === ',' && depth === 0) take(at);
  }
  return found;
}

/** The refusal each `useRefusal(…)` and `useFormRefusal(…, …)` of `script` is handed. */
export function refusalSinks(script: string): Sink[] {
  return [...script.matchAll(/\buse(Form)?Refusal\s*\(/g)].flatMap((match) => {
    const handed = argumentsOf(script, match.index + match[0].length)[match[1] ? 1 : 0];
    return handed ? [handed] : [];
  });
}

/** `script` with what it hands to that piece blanked out (its lines kept): it shapes the refusal, it paints nothing. */
export function withoutTheSinks(script: string): string {
  let out = script;
  for (const { start, end } of refusalSinks(script)) out = out.slice(0, start) + out.slice(start, end).replace(/[^\n]/g, ' ') + out.slice(end);
  return out;
}

/** The names a form that is no FormModal window paints its refusal from: the `fieldErrors` its script takes from
 *  `useFormRefusal(…)` (`{ fieldErrors: errors }`), or a computed value read from
 *  them (`saved.fieldErrors.value`, or `toSave.stillMissing(errors.value)`, without a missing field filled in since). */
export function saidByTheForms(script: string): string[] {
  const taken = [...script.matchAll(/\{([^{}]*)\}\s*=\s*useFormRefusal\s*\(/g)].flatMap(([, names]) => {
    const said = /\bfieldErrors\b(?:\s*:\s*(\w+))?/.exec(names);
    return said ? [said[1] ?? 'fieldErrors'] : [];
  });
  const whole = [...script.matchAll(/\bconst\s+(\w+)\s*=\s*useFormRefusal\s*\(/g)].map(([, name]) => `${name}.fieldErrors.value`);
  const reads = [...whole, ...taken.map((name) => `.stillMissing(${name}.value)`)];
  const computed = [...script.matchAll(/\bconst\s+(\w+)\s*=\s*computed\b(.*)/g)].filter(([, , text]) => reads.some((read) => text.includes(read)));
  return [...taken, ...computed.map(([, name]) => name)];
}
