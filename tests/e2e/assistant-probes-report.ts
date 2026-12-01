// The report of a probe run (`.artifacts/qa/<run>/assistant-probes.md`). Pure, so Vitest proves it
// (assistant-probes-report.test.ts).
import type { ProbeMeta, ProbeOutcome, ProbeVerdict } from './assistant-probes.ts';
import { probeVerdict } from './assistant-probes-verdict.ts';

/** How much of an answer the report shows. */
const ANSWER_CHARS = 300;

/** A value for one table cell: pipes escaped, lines kept as `<br>`. */
const cell = (text: string) => text.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');

/** The report of a run: the counts, one row per probe and the reasons of each failure and n.a. */
export function renderProbeReport(outcomes: ProbeOutcome[], meta: ProbeMeta): string {
  const judged = outcomes.map((outcome) => ({ outcome, verdict: probeVerdict(outcome) }));
  const count = (verdict: ProbeVerdict['verdict']) => judged.filter((row) => row.verdict.verdict === verdict).length;
  const lines = [
    '# Hub assistant QA — layer 2 probes (real model)',
    '',
    `- Run: ${meta.run}`,
    `- Answering model: ${meta.model || 'unknown'} · fallback: ${meta.fallback || 'none'} · embeddings: ${meta.service || 'unknown'}`,
    `- Probe files: ${meta.files.join(', ') || 'none'}`,
    `- Verdicts: PASS ${count('PASS')} · FAIL ${count('FAIL')} · N/A ${count('N/A')}`,
    '',
    '| Probe | Role | Lang | Expect | Verdict | Tool chosen | Phrase | Answer (first 300 chars) |',
    '|---|---|---|---|---|---|---|---|',
    ...judged.map(({ outcome, verdict }) => {
      const { probe } = outcome;
      const expected = probe.decide === 'confirm' ? `${probe.expect} (confirm)` : probe.expect;
      return `| ${probe.id} | ${probe.role} | ${probe.language} | ${expected} | ${verdict.verdict} | ${verdict.chosen} | ${cell(probe.phrase)} | ${cell(outcome.answer.slice(0, ANSWER_CHARS))} |`;
    }),
  ];
  const wrong = judged.filter((row) => row.verdict.verdict !== 'PASS');
  if (wrong.length) {
    lines.push('', '## Failures and n.a.', '');
    for (const { outcome, verdict } of wrong) {
      lines.push(`- **${outcome.probe.id}** (${verdict.verdict}): ${verdict.reasons.join('; ')} — screenshot ${outcome.screenshot || 'none'}`);
    }
  }
  return `${lines.join('\n')}\n`;
}
