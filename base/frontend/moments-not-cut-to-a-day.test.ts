// The day of a moment is the business's, never the first ten characters of what the server sends: those are the day in
// UTC, and past midnight in Madrid that is the day before (a quote answered at 0:24 said «Accepted on» yesterday,
// hub#3967). `todayIn(zone, new Date(moment))` of `lib/zone` gives the right one. A moment is known by its name, as every
// field of the server that holds one ends in `_at`, or by being the device's own clock written in UTC. What is already a
// day or a wall clock (`row.start`, `wall`), and the arithmetic on days made with `Date.UTC`, may be cut.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const CUT = String.raw`[!)]*\s*\??\.(?:(?:slice|substring|substr)\(\s*0\s*,\s*10\s*\)|split\(\s*['"]T['"]\s*\))`;
const FIELD = String.raw`\b\w*(?:_at|[a-z]At)\b`;
const INSTANT = String.raw`new Date\((?!\s*Date\.UTC)(?:[^()]|\([^()]*\))*\)\s*\.toISOString\(\)`;
const CUT_MOMENT = new RegExp(`(?:${FIELD}|${INSTANT})${CUT}`, 'g');

/** The lines of `text` where a moment is cut to its day in UTC, in a component's code or in its template. */
export function cutMoments(text: string): number[] {
  return [...text.matchAll(CUT_MOMENT)].map((match) => text.slice(0, match.index).split('\n').length);
}

describe('guardrail: no moment is cut to its day in UTC', () => {
  it('catches every way a moment is cut', () => {
    const code = [
      'formatDate(doc.decided_at.slice(0, 10), locale)',
      'formatDate(row.created_at?.substring(0, 10), locale)',
      "const [day] = sale.paid_at!.split('T');",
      'const day = answeredAt.slice(0,10);',
      'const today = new Date().toISOString().slice(0, 10);',
      'const today = new Date(Date.now()).toISOString().slice(0, 10);',
      'const day = new Date(row.at).toISOString().slice(0, 10);',
      'const day = new Date(Date.parse(text)).toISOString().slice(0, 10);',
      'const day = row.created_at',
      '  .slice(0, 10);',
    ].join('\n');
    expect(cutMoments(code)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('lets days, wall clocks and the arithmetic on days through', () => {
    const code = [
      'const day = todayIn(zone.value, new Date(doc.decided_at));',
      'const day = row.start.slice(0, 10);',
      'const day = wall.slice(0, 10);',
      'const next = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);',
      "emit('at', new Date(typed).toISOString());",
      "const format = value.split(' ');",
    ].join('\n');
    expect(cutMoments(code)).toEqual([]);
  });

  it('no screen cuts a moment to its day in UTC', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: true }), cutMoments)).flat();
    expect(found, 'take the day in the business: todayIn(zone, new Date(moment)), with useBusinessZone()').toEqual([]);
  }, NO_CLOCK);
});
