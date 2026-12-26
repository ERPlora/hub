// Every list that reads a filter «from / to» as a whole number (`wholeFilter` of `base/frontend/lib/whole-filters.ts`)
// says on its column that the range steps by whole numbers (`step: 1`), so the table hands each end over with the
// thousands of the page's language. Without it the table reads the end with a single decimal mark first, and «1,000»
// in English reaches the page as «1.000», which is no whole number. Each such list runs `itIsAWholeRange` in its test.
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { frontendSources, HUB, hubFrontends } from './frontend-sources';
import { itIsAWholeRange } from './whole-filter';

const READS_WHOLE = /\bwholeFilterErrors\([^,]+,\s*\[([^\]]*)\]/;
const WHOLE_RANGE = /type: 'range'[^}]*\bstep: 1\b/g;
const QUOTED = /'[^']+'/g;

/** Why a list's source falls short: it reads more whole ranges than it says; `''` when it does not. */
function shortOfWholeRanges(source: string): string {
  const ends = source.match(READS_WHOLE)?.[1].match(QUOTED)?.length ?? 0;
  const said = source.match(WHOLE_RANGE)?.length ?? 0;
  return said * 2 < ends ? `reads ${ends / 2} whole range(s), says ${said}` : '';
}

const lists = async (): Promise<Array<{ path: string; source: string }>> => {
  const paths = (await Promise.all(hubFrontends({ ui: false }).map(({ dir }) => frontendSources(dir).catch(() => [])))).flat();
  const read = await Promise.all(paths.map(async (path) => ({ path, source: await readFile(path, 'utf8') })));
  return read.filter(({ source }) => READS_WHOLE.test(source));
};

describe('a list that reads a range as whole numbers', () => {
  it('says so on its column, and its test runs itIsAWholeRange', async () => {
    const found = await lists();
    expect(found.length).toBeGreaterThan(0);
    const short = found.filter(({ source }) => shortOfWholeRanges(source)).map(({ path, source }) => `${relative(HUB, path)}: ${shortOfWholeRanges(source)}`);
    expect(short).toEqual([]);
    const tests = await Promise.all(found.map(({ path }) => readFile(path.replace(/\.vue$/, '.test.ts'), 'utf8').catch(() => '')));
    expect(found.filter((_, index) => !tests[index].includes('itIsAWholeRange(')).map(({ path }) => relative(HUB, path))).toEqual([]);
  });

  it('the check sees what it looks for', () => {
    const page = (ranges: string) => `wholeFilterErrors(filters.value, ['seats_from', 'seats_to'], t);\n${ranges}`;
    expect(shortOfWholeRanges(page("filter: { type: 'range' },"))).toBe('reads 1 whole range(s), says 0');
    expect(shortOfWholeRanges(page("filter: { type: 'range', step: 1 },"))).toBe('');
    expect(shortOfWholeRanges(page("filter: { type: 'range', keys: ['a', 'b'], min: 0, step: 1 },"))).toBe('');
    expect(shortOfWholeRanges(page("filter: { type: 'range', step: 10 },"))).toBe('reads 1 whole range(s), says 0');
  });
});

describe('itIsAWholeRange', () => {
  const open = (filter: unknown) => async () => ({ prop: <T>() => [{ key: 'seats', filter }] as T });
  itIsAWholeRange(open({ type: 'range', step: 1 }), 'seats');
  itIsAWholeRange(open({ type: 'range', keys: ['min', 'max'], min: 0, step: 1 }), 'seats');
});
