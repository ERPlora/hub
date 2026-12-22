// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { codesInSentences, codesInTheHub } from './codes-in-sentences';

const PATH = 'apps/x/frontend/lib/x.ts';
const scanOf = (source: string): string[] => codesInSentences(PATH, source);
const said = (line: number, name: string, value: string): string =>
  `${PATH}:${line}: puts ${value} as it comes from the server into the {${name}} of a translated sentence: say it in the reader's language, and one the screen does not know with a sentence of its own`;

describe('codesInSentences: a code of the server inside a translated sentence (hub#3965)', () => {
  it('sees a code handed over by its own name, also from a function’s argument', () => {
    const source = "export function kindLabel(kind: string, t: Translate): string {\n  return KNOWN.has(kind) ? t(`x.kinds.${kind}`) : t('x.kinds.other', { kind });\n}";
    expect(scanOf(source)).toEqual([said(2, 'kind', 'kind')]);
  });

  it('sees a code read from a record, whatever the sentence calls it and however it is wrapped', () => {
    expect(scanOf("t('x.rejected', { reason: row.rejected_reason })")).toEqual([said(1, 'reason', 'row.rejected_reason')]);
    expect(scanOf("t('x.said', { what: String(row?.status ?? '') })")).toEqual([said(1, 'what', "String(row?.status ?? '')")]);
    expect(scanOf("t('x.said', { what: job.last_kind || '—', name: job.name })")).toEqual([said(1, 'what', "job.last_kind || '—'")]);
    expect(scanOf("t('x.said', { what: shown.value!.submit_state })")).toEqual([said(1, 'what', 'shown.value!.submit_state')]);
  });

  it('sees it in a template, in a plural, through another t and with the sentence chosen on the spot', () => {
    expect(scanOf("<p>\n  {{ $t('x.said', { type: row.type }) }}\n</p>")).toEqual([said(2, 'type', 'row.type')]);
    expect(scanOf("t('x.many', { n, state }, n)")).toEqual([said(1, 'state', 'state')]);
    expect(scanOf("phrasing.value.t(ok ? 'x.a' : pick('x.b', 1), { detail: answer.detail })")).toEqual([said(1, 'detail', 'answer.detail')]);
  });

  it('lets through a code already said in words: by its own sentence, or by a function', () => {
    expect(scanOf("const kind = t(`x.formats.${sample.format}`);\nt('x.file', { kind, name: sample.name })")).toEqual([]);
    expect(scanOf("t('x.said', { status: t(`x.statuses.${row.status}`) })")).toEqual([]);
    expect(scanOf("t('x.said', { status: statusWord(row.status) })")).toEqual([]);
  });

  it('judges a name by the last value it was given before the sentence', () => {
    expect(scanOf("const status = row.status;\nt('x.said', { status })")).toEqual([said(2, 'status', 'status')]);
    expect(scanOf("const status = word(a);\nfunction b(status: string) {\n  return t('x.said', { status });\n}")).toEqual([said(3, 'status', 'status')]);
  });

  it('lets through what is no code, and a call that is no sentence', () => {
    expect(scanOf("t('x.said', { name: row.name, reason: refusal.message, count: rows.length })")).toEqual([]);
    expect(scanOf("t('x.notImported', { reason: error })")).toEqual([]);
    expect(scanOf("t('x.called', { host: entry.host, status: entry.status })")).toEqual([]);
    expect(scanOf("format('x', { kind: row.kind });\nemit('changed', { status })")).toEqual([]);
    expect(scanOf("t('x.said')")).toEqual([]);
  });
});

describe('the hub’s screens', () => {
  it('put no code of the server into a translated sentence', () => {
    expect(codesInTheHub()).toEqual([]);
  });
});
