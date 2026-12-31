// @vitest-environment node
// A scenario's golden path and setup: the tool calls a perfect assistant would make, run in the business by the Hub's own
// tool path as its owner with no model, in batches whose later steps take values from the results of earlier ones.
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

import { GOLDEN_PY, goldenCommand, parseStepResults, resolved, runEveryStep, runSteps, type StepRun } from './assistant-golden';
import type { ToolStep } from './assistant-scenario';

const ok = (content: unknown): StepRun => ({ tool: '', outcome: 'ok', code: '', content: JSON.stringify(content), card: false });

describe('resolved', () => {
  const results = { cats: { rows: [{ id: 'c1', name: 'Bebidas' }, { id: 'c2', name: 'Cafés' }] }, sale: { id: 's1', lines: [{ id: 'l1', product_name: 'Agua mineral' }] } };

  it('writes into a step the values of earlier results it names by their fields', () => {
    const args = { category_ids: [{ $ref: 'cats', where: { name: 'bebidas' }, take: 'id' }], sale_id: { $ref: 'sale', take: 'id' }, lines: [{ line_id: { $ref: 'sale', where: { product_name: 'Agua mineral' }, take: 'id' } }] };
    expect(resolved(args, results)).toEqual({ category_ids: ['c1'], sale_id: 's1', lines: [{ line_id: 'l1' }] });
  });

  it('stops on a value it cannot find, naming the step and what it looked for', () => {
    expect(() => resolved({ x: { $ref: 'cats', where: { name: 'Vinos' }, take: 'id' } }, results)).toThrow(/cats has no .*Vinos/);
    expect(() => resolved({ x: { $ref: 'nope', take: 'id' } }, results)).toThrow(/no step nope/);
  });
});

describe('runSteps', () => {
  const steps: ToolStep[] = [
    { id: 'cats', tool: 'inventory.category.list', arguments: {} },
    { tool: 'tax.category.list', arguments: { search: 'comida' } },
    { tool: 'inventory.product.update', arguments: { product: 'BEB-01', category_ids: [{ $ref: 'cats', where: { name: 'Bebidas' }, take: 'id' }] } },
  ];

  it('runs consecutive steps together until one needs an earlier result, then the rest with it written in', () => {
    const batches: ToolStep[][] = [];
    const run = runSteps(steps, (batch) => {
      batches.push(batch);
      return batch.map((step) => ({ ...ok(step.id === 'cats' ? { rows: [{ id: 'c1', name: 'Bebidas' }] } : {}), tool: step.tool }));
    });
    expect(batches.map((batch) => batch.map((step) => step.tool))).toEqual([['inventory.category.list', 'tax.category.list'], ['inventory.product.update']]);
    expect(batches[1][0].arguments).toEqual({ product: 'BEB-01', category_ids: ['c1'] });
    expect(run.failed).toBeNull();
    expect(run.results).toHaveLength(3);
  });

  it('stops at the first step that did not run, saying which and why', () => {
    const run = runSteps(steps, (batch) => batch.map((step, index) => (index === 1 ? { tool: step.tool, outcome: 'error', code: 'invalid_payload', content: '{"error":{"message":"bad"}}', card: false } : { ...ok({}), tool: step.tool })));
    expect(run.failed).toEqual({ step: 2, tool: 'tax.category.list', why: 'error invalid_payload: {"error":{"message":"bad"}}' });
    expect(run.results).toHaveLength(2);
  });

  it('stops when a value cannot be written in, before running its batch', () => {
    const run = runSteps(steps, (batch) => batch.map((step) => ({ ...ok({ rows: [] }), tool: step.tool })));
    expect(run.failed?.step).toBe(3);
    expect(run.failed?.why).toMatch(/cats has no/);
  });
});

describe('runEveryStep', () => {
  it('goes on after a step that fails, and says of one that needs its result why it did not run', () => {
    const steps: ToolStep[] = [
      { id: 'order', tool: 'sale.order.open', arguments: {} },
      { id: 'zone', tool: 'table.zone.create', arguments: {} },
      { tool: 'sale.sale.complete', arguments: { order_id: { $ref: 'order', take: 'id' } } },
      { tool: 'table.table.create', arguments: { zone_id: { $ref: 'zone', take: 'id' } } },
    ];
    const asked: ToolStep[][] = [];
    const results = runEveryStep(steps, (batch) => {
      asked.push(batch);
      return batch.map((step) => (step.id === 'order' ? { tool: step.tool, outcome: 'error', code: 'sale.closed', content: '{}', card: false } : { ...ok({ id: 'z1' }), tool: step.tool }));
    });
    expect(results.map((result) => [result.tool, result.outcome])).toEqual([['sale.order.open', 'error'], ['table.zone.create', 'ok'], ['sale.sale.complete', 'not_run'], ['table.table.create', 'ok']]);
    expect(results[2].code).toMatch(/no step order ran before/);
    expect(asked.map((batch) => batch.length)).toEqual([2, 1]);
    expect(asked[1][0].arguments).toEqual({ zone_id: 'z1' });
  });
});

describe('goldenCommand and GOLDEN_PY', () => {
  it('runs a batch in the business as its owner: the setup by the tool runner, the golden path through the assistant\'s turn', () => {
    const command = goldenCommand({ file: '/tmp/steps.json', mode: 'golden', language: 'es', through: 'turn' }, { PATH: '/bin', GONE: undefined });
    expect(command).toEqual({
      file: 'uv',
      args: ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', GOLDEN_PY],
      env: { PATH: '/bin', QA_GOLDEN_FILE: '/tmp/steps.json', QA_GOLDEN_MODE: 'golden', QA_GOLDEN_LANGUAGE: 'es', QA_GOLDEN_THROUGH: 'turn', QA_GOLDEN_HUB: 'a' },
    });
    expect(GOLDEN_PY).toContain('get_operation("base.assistant.turn")');
    expect(GOLDEN_PY).toContain('shared.run_tool(ctx, get_operation(step["tool"])');
    expect(GOLDEN_PY).toContain('"accepted": True');
    expect(GOLDEN_PY).toContain('confirm_word');
    const parsed = spawnSync('python3', ['-c', 'import ast, sys; ast.parse(sys.stdin.read())'], { input: GOLDEN_PY, encoding: 'utf8' });
    expect(parsed.status, parsed.stderr).toBe(0);
  });

  it('runs the golden path by the tool runner when it is not through the turn, so it never needs the server\'s chat', () => {
    const command = goldenCommand({ file: '/tmp/steps.json', mode: 'golden', language: 'es', through: 'runner' }, {});
    expect(command.env.QA_GOLDEN_THROUGH).toBe('runner');
    expect(GOLDEN_PY).toMatch(/run_one = through_turn if golden and os\.environ\["QA_GOLDEN_THROUGH"\] == "turn" else by_runner/);
  });

  it('runs the batch in the business of the run, as its owner, and by the tool runner unless told otherwise', () => {
    const command = goldenCommand({ file: '/tmp/steps.json', mode: 'setup', language: 'es', hub: 'b' }, {});
    expect(command.args.slice(4, 6)).toEqual(['--hub', 'b']);
    expect(command.env).toMatchObject({ QA_GOLDEN_HUB: 'b', QA_GOLDEN_THROUGH: 'runner' });
    expect(GOLDEN_PY).toContain('scope = Scope("host", os.environ["QA_GOLDEN_HUB"])');
    expect(GOLDEN_PY).toContain('Membership.objects.filter(host=os.environ["QA_GOLDEN_HUB"], role=Membership.Role.OWNER)');
  });

  it('runs a step that reaches the business from outside as the platform, never as the owner', () => {
    expect(GOLDEN_PY).toMatch(/if step\.get\("outside"\):\s+return .*from_outside\(step/);
    expect(GOLDEN_PY).toContain('actor="qa-" + uuid.uuid4().hex');
  });

  it('goes on with a setup after a step that raises, and stops a golden path there', () => {
    expect(GOLDEN_PY).toMatch(/if golden:\s+break/);
  });

  it('reads what each step answered from the shell\'s last line', () => {
    expect(parseStepResults('9 objects imported\n[{"tool": "a.b.c", "outcome": "ok", "code": "", "content": "{}", "card": true}]')).toEqual([{ tool: 'a.b.c', outcome: 'ok', code: '', content: '{}', card: true }]);
    expect(() => parseStepResults('Traceback: boom')).toThrow(/did not answer/);
  });
});
