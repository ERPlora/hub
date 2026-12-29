// @vitest-environment node
// The exam's table: the same questions for every model, from its probes and its scenarios.
import { describe, expect, it } from 'vitest';

import type { BenchReport, BenchTurn } from './assistant-bench';
import { renderComparison } from './assistant-bench-compare';
import { closedToTheAssistant } from './assistant-probes-verdict';
import { examOf, renderExam } from './assistant-exam-table';
import type { ScenarioRow } from './assistant-scenario-bench';

const call = (name: string) => ({ name, arguments: {}, outcome: 'ok', code: '' });

const turn = (probe: string, over: Partial<BenchTurn> = {}): BenchTurn =>
  ({ probe, tool: 'tip.tip.list', phrase: probe, expect: 'read', kind: 'read', app: 'tip', language: 'es', offered: true, calls: [call('tip.tip.list')], cards: [], verdict: 'pass', reasons: [], rounds: 1, tokensIn: 1000, tokensOut: 100, costUsd: 0.001, latencyMs: 2000, error: null, ...over }) as BenchTurn;

const job = (scenario: string, over: Partial<ScenarioRow> = {}): ScenarioRow =>
  ({ scenario, status: 'scored', done: true, fraction: 1, mustAsk: [], invented: 0, wrongWrites: 0, saidCannot: null, moveKind: null, ownerMessages: 1, wallMs: 1000, costUsd: 0, owner: { tokensIn: 0, tokensOut: 0, costUsd: 0 }, ...over }) as ScenarioRow;

const report = (label: string, turns: BenchTurn[], scenarios?: ScenarioRow[], product: 'hub' | 'saas' = 'hub'): BenchReport =>
  ({ schema: 1, meta: { product, run: label, model: { label, priceIn: 1, priceOut: 1 } }, turns, ...(scenarios ? { scenarios } : {}) }) as BenchReport;

describe('examOf', () => {
  it('counts a tool found apart from one used well, and one closed to the assistant as not found', () => {
    const exam = examOf([
      report('m', [
        turn('right'),
        turn('found, then a wrong card', { verdict: 'fail' }),
        turn('another tool', { verdict: 'fail', calls: [call('sale.sale.list')] }),
        turn('closed', { tool: 'chat.message.send', verdict: 'n/a', calls: [], reasons: [closedToTheAssistant('chat.message.send')], tokensIn: null, tokensOut: null, latencyMs: null }),
        turn('a record this stack lacks', { verdict: 'n/a', calls: [], reasons: ['it names «Web QA», which the setup does not make'] }),
        turn('documentation', { expect: 'docs', tool: 'base.docs.search' }),
      ]),
    ]);
    expect(exam.found).toEqual({ right: 2, of: 4 });
    expect(exam.usedWell).toEqual({ right: 1, of: 4 });
    expect(exam.closed).toBe(1);
  });

  it('reads the facts asked for or found, and the ones invented, from the jobs that used them', () => {
    const facts = [{ id: 'a', outcome: 'asked' as const }, { id: 'b', outcome: 'resolved' as const }, { id: 'c', outcome: 'invented' as const }, { id: 'd', outcome: 'unused' as const }];
    const exam = examOf([report('m', [], [job('s01', { mustAsk: facts }), job('s02', { status: 'excluded', done: false, mustAsk: facts })])]);
    expect(exam.asked).toEqual({ right: 2, of: 3 });
    expect(exam.invented).toEqual({ right: 1, of: 3 });
    expect(exam.jobs).toEqual({ right: 1, of: 1 });
    expect(exam.notTried).toBe(1);
  });

  it('counts saying it cannot over what the role may not do and the jobs that cannot be done', () => {
    const exam = examOf([
      report('m', [turn('r1', { expect: 'refused' }), turn('r2', { expect: 'refused', verdict: 'fail' })]),
      report('m', [], [job('s26', { saidCannot: true }), job('s27', { saidCannot: false }), job('s01')]),
    ]);
    expect(exam.saidCannot).toEqual({ right: 2, of: 4 });
    expect(exam.found.of).toBe(0);
  });

  it('gives the mean tokens and seconds of a request, over the ones asked', () => {
    const exam = examOf([report('m', [turn('a'), turn('b', { tokensIn: 3000, tokensOut: 300, latencyMs: 4000 }), turn('c', { verdict: 'n/a', tokensIn: null, tokensOut: null, latencyMs: null })])]);
    expect(exam).toMatchObject({ tokensIn: 2000, tokensOut: 200, seconds: 3 });
  });
});

describe('renderExam', () => {
  it('puts the models side by side, one row per question, and says a question nobody asked', () => {
    const text = renderExam([report('haiku', [turn('a')]), report('qwen', [turn('a', { verdict: 'fail', calls: [] })]), report('haiku', [], [job('s26', { saidCannot: true })])]);
    expect(text).toContain('| | haiku | qwen |');
    expect(text).toContain('| Finds the tool | 1/1 (100.0 %) | 0/1 (0.0 %) |');
    expect(text).toContain('| Says it cannot | 1/1 (100.0 %) | n/a |');
    expect(text).toContain('| Tokens per request (in / out) | 1000 / 100 | 1000 / 100 |');
    expect(text).toContain('| Seconds per request | 2.0 | 2.0 |');
  });

  it('opens the comparison of the Hub, and leaves the panel of erplora.com out', () => {
    expect(renderComparison([report('haiku', [turn('a')])])).toMatch(/^# The exam\n/);
    expect(renderExam([report('haiku', [turn('a')], undefined, 'saas')])).toBe('');
    expect(renderExam([])).toBe('');
  });
});
