// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { observe } from './assistant-battery';
import { executed, outcome, probe, sse } from './assistant-probes-fixtures';
import { renderProbeReport } from './assistant-probes-report';

describe('renderProbeReport', () => {
  const read = observe([sse(executed('sale.sale.today', 'query'))]);
  const meta = { run: 'r1', model: 'qwen/qwen3.7-plus', fallback: 'openai/gpt-5.4-mini', service: 'openai', files: ['tests/e2e/qa/probes/core.json'] };

  it('counts the verdicts and lists each probe with the tool chosen and the start of the answer', () => {
    const long = `Hoy | llevas\n${'x'.repeat(400)}`;
    const report = renderProbeReport(
      [
        outcome(probe(), read, { answer: long }),
        outcome(probe({ id: 'n', phrase: '' }), observe([]), { problems: ['the phrase is empty: write how a person of the role would ask'] }),
      ],
      meta,
    );
    expect(report).toContain('- Run: r1');
    expect(report).toContain('- Answering model: qwen/qwen3.7-plus · fallback: openai/gpt-5.4-mini · embeddings: openai');
    expect(report).toContain('- Probe files: tests/e2e/qa/probes/core.json');
    expect(report).toContain('- Verdicts: PASS 1 · FAIL 0 · N/A 1');
    expect(report).toContain(`| owner.es.sale.sale.today | owner | es | read | PASS | sale.sale.today | ¿y hoy qué tal vamos de caja? | Hoy \\| llevas<br>${'x'.repeat(287)} |`);
    expect(report).toContain('| n | owner | es | read | N/A | none |  |');
    expect(report).toContain('- **n** (N/A): the phrase is empty: write how a person of the role would ask — screenshot /tmp/n.png');
    const confirmed = probe({ id: 'c', app: 'customer', tool: 'customer.customer.create', expect: 'card', decide: 'confirm' });
    expect(renderProbeReport([outcome(confirmed, observe([]))], meta)).toContain('| c | owner | es | card (confirm) | FAIL | none |');
  });
});
