// What the model is told at once of what an operation answered (`cutResult`): whole while it fits, else its longest list
// cut with how many rows there were and how to read on; always data that can be written as JSON.
import { describe, expect, it } from 'vitest';

import { cutResult, MAX_RESULT_CHARS } from './assistant-result-cut';

const rows = (count: number) => Array.from({ length: count }, (_, index) => ({ id: index, name: `Customer ${index} ${'x'.repeat(80)}` }));
const written = (value: unknown) => JSON.stringify(value).length;

interface Cut {
  rows: { id: number }[];
  tags: string[];
  total: number;
  cut: string;
}

describe('cutResult', () => {
  it('leaves an answer that fits as it is', () => {
    const result = { rows: rows(3), total: 3 };
    expect(cutResult(result, {})).toBe(result);
    expect(cutResult(undefined, {})).toBeUndefined();
  });

  it('keeps the first whole rows of the longest list, says how many there were and where the next ones start', () => {
    const result = { rows: rows(500), tags: ['a', 'b'], total: 900 };
    const cut = cutResult(result, {}) as Cut;
    const kept = cut.rows.length;

    expect(written(cut)).toBeLessThanOrEqual(MAX_RESULT_CHARS);
    expect(written({ ...cut, rows: result.rows.slice(0, kept + 1) })).toBeGreaterThan(MAX_RESULT_CHARS);
    expect(cut.rows).toEqual(result.rows.slice(0, kept));
    expect([cut.tags, cut.total]).toEqual([['a', 'b'], 900]);
    expect(cut.cut).toContain(`Only the first ${kept} of the 500 rows fit here`);
    expect(cut.cut).toContain(`offset ${kept}`);
    expect(cut.cut).toContain('limit');
    expect(result.rows).toHaveLength(500);
  });

  it('counts the next page from the one that was asked, as the answer or else the input says it', () => {
    const ofInput = cutResult({ rows: rows(500) }, { offset: 200 }) as Cut;
    expect(ofInput.cut).toContain(`offset ${200 + ofInput.rows.length}`);
    const ofAnswer = cutResult({ rows: rows(500), offset: 100 }, { offset: 200 }) as Cut;
    expect(ofAnswer.cut).toContain(`offset ${100 + ofAnswer.rows.length}`);
  });

  it.each([
    ['one long text', { text: '"quoted" \n'.repeat(5000) }],
    ['a list whose first row alone does not fit', { rows: [{ note: 'x'.repeat(20_000) }, { note: 'y' }] }],
    ['a list with nothing around it', rows(500)],
  ])('tells the first characters, as a text, of %s', (_what, result) => {
    const whole = JSON.stringify(result);
    const cut = cutResult(result, {}) as { cut: string; answer: string };

    expect(written(cut)).toBeLessThanOrEqual(MAX_RESULT_CHARS);
    expect(cut.answer.length).toBeGreaterThan(1000);
    expect(whole.startsWith(cut.answer)).toBe(true);
    expect(cut.cut).toContain(`Only the first ${cut.answer.length} of the ${whole.length} characters`);
  });
});
