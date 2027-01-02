import { defineComponent } from 'vue';
import { describe, expect, it } from 'vitest';

import { attemptKeys, lastOfIsAnotherAttempt, lostAnswer } from '../../../../base/frontend/__tests__/attempts';
import { type Answers, flush, mountReports } from '../__tests__/mount-reports';
import { block, report } from '../__tests__/fixtures';
import type { BlockOut, ReportOut } from '../../../../frontend/generated/operation-types/reports';
import { useNotebook } from './useNotebook';

async function setup(saved: ReportOut = report(), recalculated: Answers[string] = [200, block()]) {
  const Host = defineComponent({
    setup: () => ({ notebook: useNotebook('r1') }),
    template: '<div />',
  });
  const m = await mountReports(Host, {
    answers: {
      '/api/reports/reports/detail': [200, saved],
      '/api/reports/blocks/recalculate': recalculated,
    },
  });
  await flush();
  return { ...m, notebook: (m.wrapper.vm as unknown as { notebook: ReturnType<typeof useNotebook> }).notebook };
}

/** The block as calculated for one period: its only output says which. */
function of(id: string, text: string): BlockOut {
  const shown = block(id);
  return { ...shown, result: shown.result && { ...shown.result, outputs: [{ type: 'text', text }] } };
}

describe('useNotebook', () => {
  it('reads detail once and recalculates its blocks without subscribing to it', async () => {
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const m = await setup(saved);
    expect(m.sent().filter((call) => call.path === '/api/reports/reports/detail')).toHaveLength(1);
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => call.body)).toEqual([{ id: 'b1' }, { id: 'b2' }]);
    expect(m.params('reports.report.detail')).toEqual([]);
    expect(m.notebook.report.value?.id).toBe('r1');
    expect(m.notebook.status.value).toBe('ready');
  });

  it('shows every block calculating as the report opens, and calculates them one after another', async () => {
    const releases: ((response: Response) => void)[] = [];
    const held = () => new Promise<Response>((resolve) => releases.push(resolve));
    const saved = { ...report(), blocks: [{ ...block('b1'), result: null }, { ...block('b2'), position: 2, result: null }] };
    const { notebook, ...m } = await setup(saved, held);
    const asked = () => m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => call.body);
    expect([notebook.calculating('b1'), notebook.calculating('b2')]).toEqual([true, true]);
    expect(asked()).toEqual([{ id: 'b1' }]);
    releases[0](Response.json(block('b1')));
    await flush();
    expect([notebook.calculating('b1'), notebook.calculating('b2')]).toEqual([false, true]);
    expect(asked()).toEqual([{ id: 'b1' }, { id: 'b2' }]);
    releases[1](Response.json({ ...block('b2'), position: 2 }));
    await flush();
    expect([notebook.calculating('b1'), notebook.calculating('b2')]).toEqual([false, false]);
    expect(notebook.report.value?.blocks.map((item) => item.result?.status)).toEqual(['done', 'done']);
  });

  it('asks a block again from its request and its data, showing it calculating until its new answer arrives', async () => {
    const m = await setup();
    let release: (response: Response) => void = () => undefined;
    m.answerBy({ '/api/reports/blocks/run': () => new Promise<Response>((resolve) => (release = resolve)) });
    const failed = block('b1');
    const asked = m.notebook.again(failed);
    await flush();
    expect(m.notebook.calculating('b1')).toBe(true);
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/run').map((call) => call.body)).toEqual([
      { report_id: 'r1', block_id: 'b1', request: failed.request, sources: [{ key: 'sales', params: { status: 'completed' } }], again: true },
    ]);
    release(Response.json({ ...of('b1', 'Asked again'), told: '{}' }));
    await asked;
    expect(m.notebook.calculating('b1')).toBe(false);
    expect(m.notebook.report.value?.blocks[0].result?.outputs).toEqual([{ type: 'text', text: 'Asked again' }]);
  });

  it("follows the period a request made the report's: its other blocks are calculated again, not the one that asked", async () => {
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const m = await setup(saved);
    const before = m.sent().length;
    const december = { period: 'custom', period_from: '2026-12-01', period_to: '2026-12-31' } as const;
    expect(m.notebook.followPeriod(december, 'b2')).toBe(1);
    await flush();
    expect(m.notebook.report.value).toMatchObject(december);
    const again = m.sent().slice(before).filter((call) => call.path === '/api/reports/blocks/recalculate');
    expect(again.map((call) => call.body)).toEqual([{ id: 'b1' }]);
  });

  it('leaves the report as it was when the request counted its own period', async () => {
    const m = await setup();
    const before = m.sent().length;
    expect(m.notebook.followPeriod({ period: 'this_month', period_from: null, period_to: null }, 'b2')).toBe(0);
    await flush();
    expect(m.notebook.report.value?.period).toBe('this_month');
    expect(m.sent().slice(before)).toEqual([]);
  });

  it('keeps a block-level recalculation error and can retry it', async () => {
    const m = await setup();
    m.answerBy({ '/api/reports/blocks/recalculate': [503, { error: { code: 'busy', message: 'Busy' } }] });
    await m.notebook.recalculate('b1');
    expect(m.notebook.errors.value.b1).toBe('Busy');
    expect(m.notebook.report.value?.blocks).toHaveLength(1);
    m.answerBy({ '/api/reports/blocks/recalculate': [200, block()] });
    await m.notebook.recalculate('b1');
    expect(m.notebook.errors.value.b1).toBeUndefined();
  });

  it('changes chart, duplicates, moves and deletes through their commands', async () => {
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const m = await setup(saved);
    m.answerBy({
      '/api/reports/blocks/chart': [200, { ...block('b1'), chart: 'bar' }],
      '/api/reports/blocks/duplicate': [201, { ...block('copy'), position: 2 }],
      '/api/reports/blocks/move': [200, { ...block('b2'), position: 1 }],
      '/api/reports/blocks/delete': [200, { id: 'b1' }],
    });
    await m.notebook.setChart(block('b1'), 'bar');
    expect(m.notebook.report.value?.blocks[0].chart).toBe('bar');
    await m.notebook.duplicate(block('b1'));
    expect(m.notebook.report.value?.blocks.map((item) => item.id)).toEqual(['b1', 'copy', 'b2']);
    await m.notebook.move(block('b2'), 1);
    expect(m.notebook.report.value?.blocks.map((item) => item.id)).toEqual(['b2', 'b1', 'copy']);
    await m.notebook.delete('b1');
    expect(m.notebook.report.value?.blocks.map((item) => item.id)).toEqual(['b2', 'copy']);
  });

  it('a block duplicated again after a lost answer is the same attempt, and its copy shows once', async () => {
    const copy = { ...block('copy'), position: 2 };
    const m = await setup({ ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] });
    const shown = () => m.notebook.report.value?.blocks.map((item) => item.id);
    m.answerBy({
      '/api/reports/blocks/duplicate': lostAnswer,
      '/api/reports/reports/save': [200, { ...report(), blocks: [block('b1'), copy, { ...block('b2'), position: 3 }] }],
    });
    await expect(m.notebook.duplicate(block('b1'))).rejects.toMatchObject({ code: 'answer_lost' });
    expect(shown()).toEqual(['b1', 'b2']);
    // Saving answers with the copy the lost try had made.
    await m.notebook.save('November');
    m.answerBy({ '/api/reports/blocks/duplicate': [201, copy] });
    await m.notebook.duplicate(block('b1'));
    expect(shown()).toEqual(['b1', 'copy', 'b2']);
    await m.notebook.duplicate(block('b2'));
    lastOfIsAnotherAttempt(3, attemptKeys(m.sent(), '/api/reports/blocks/duplicate'), /^block-copy-[0-9a-f-]{36}$/);
  });

  it('saves a title and applies a period before recalculating', async () => {
    const m = await setup();
    m.answerBy({
      '/api/reports/reports/save': [200, { ...report(), title: 'Saved title' }],
      '/api/reports/reports/period': [200, { ...report(), period: 'last_7_days' }],
      '/api/reports/blocks/recalculate': [200, block()],
    });
    await m.notebook.save('Saved title');
    expect(m.notebook.report.value?.title).toBe('Saved title');
    await m.notebook.changePeriod({ period: 'last_7_days', period_from: null, period_to: null });
    expect(m.notebook.report.value?.period).toBe('last_7_days');
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').length).toBeGreaterThan(1);
  });

  it('keeps the result on screen when someone else has calculated the block since and the answer brings none', async () => {
    const m = await setup();
    const unseen = { ...block(), result: null };
    const shown = () => m.notebook.report.value?.blocks.map((item) => item.result?.status);
    m.answerBy({
      '/api/reports/blocks/chart': [200, { ...unseen, chart: 'bar' }],
      '/api/reports/blocks/duplicate': [201, { ...unseen, id: 'copy', position: 2 }],
      '/api/reports/reports/save': [200, { ...report(), title: 'Saved title', blocks: [unseen, { ...unseen, id: 'copy', position: 2 }] }],
    });
    await m.notebook.setChart(block(), 'bar');
    expect([m.notebook.report.value?.blocks[0].chart, shown()]).toEqual(['bar', ['done']]);
    await m.notebook.duplicate(block());
    expect(shown()).toEqual(['done', 'done']);
    await m.notebook.save('Saved title');
    expect([m.notebook.report.value?.title, shown()]).toEqual(['Saved title', ['done', 'done']]);
  });

  it('calculates once each block still waiting its turn when the period changes as the report opens', async () => {
    const releases: ((response: Response) => void)[] = [];
    const held = () => new Promise<Response>((resolve) => releases.push(resolve));
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const m = await setup(saved, held);
    m.answerBy({ '/api/reports/reports/period': [200, { ...saved, period: 'last_7_days' }], '/api/reports/blocks/recalculate': held });
    await m.notebook.changePeriod({ period: 'last_7_days', period_from: null, period_to: null });
    releases[0](Response.json(block('b1')));
    await flush();
    releases[1](Response.json(block('b1')));
    await flush();
    const asked = m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => (call.body as { id: string }).id);
    expect(asked.filter((id) => id === 'b2')).toHaveLength(1);
  });

  it('never shows the figures of the period left behind: the block being calculated as the period changes is calculated again', async () => {
    const releases: ((response: Response) => void)[] = [];
    const held = () => new Promise<Response>((resolve) => releases.push(resolve));
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const { notebook, ...m } = await setup(saved, held);
    const asked = () => m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => (call.body as { id: string }).id);
    const text = (id: string) => notebook.report.value?.blocks.find((item) => item.id === id)?.result?.outputs[0];
    m.answerBy({ '/api/reports/reports/period': [200, { ...saved, period: 'this_year' }], '/api/reports/blocks/recalculate': held });
    const changed = notebook.changePeriod({ period: 'this_year', period_from: null, period_to: null });
    await flush();
    releases[0](Response.json(of('b1', 'This month')));
    await flush();
    expect([notebook.calculating('b1'), text('b1')]).toEqual([true, { type: 'text', text: 'Sales are up.' }]);
    expect(asked()).toEqual(['b1', 'b1']);
    releases[1](Response.json(of('b1', 'This year')));
    await flush();
    releases[2](Response.json({ ...of('b2', 'This year'), position: 2 }));
    await changed;
    await flush();
    expect(asked()).toEqual(['b1', 'b1', 'b2']);
    expect([notebook.calculating('b1'), notebook.calculating('b2')]).toEqual([false, false]);
    expect([text('b1'), text('b2')]).toEqual([{ type: 'text', text: 'This year' }, { type: 'text', text: 'This year' }]);
  });

  it('never shows the error of a calculation of the period left behind', async () => {
    const releases: ((response: Response) => void)[] = [];
    const held = () => new Promise<Response>((resolve) => releases.push(resolve));
    const { notebook, ...m } = await setup(report(), held);
    m.answerBy({ '/api/reports/reports/period': [200, { ...report(), period: 'this_year' }], '/api/reports/blocks/recalculate': held });
    const changed = notebook.changePeriod({ period: 'this_year', period_from: null, period_to: null });
    await flush();
    releases[0](Response.json({ error: { code: 'busy', message: 'Busy' } }, { status: 503 }));
    await flush();
    expect([notebook.calculating('b1'), notebook.errors.value.b1]).toEqual([true, undefined]);
    releases[1](Response.json(block('b1')));
    await changed;
    await flush();
    expect([notebook.calculating('b1'), notebook.errors.value.b1]).toEqual([false, undefined]);
  });

  it('shows only the figures of the last period chosen when it changes twice while a block is calculated', async () => {
    const releases: ((response: Response) => void)[] = [];
    const held = () => new Promise<Response>((resolve) => releases.push(resolve));
    const { notebook, ...m } = await setup(report(), held);
    const text = () => notebook.report.value?.blocks[0].result?.outputs[0];
    m.answerBy({ '/api/reports/reports/period': [200, report()], '/api/reports/blocks/recalculate': held });
    const first = notebook.changePeriod({ period: 'this_year', period_from: null, period_to: null });
    await flush();
    releases[0](Response.json(of('b1', 'This month')));
    await flush();
    const second = notebook.changePeriod({ period: 'last_7_days', period_from: null, period_to: null });
    await flush();
    releases[1](Response.json(of('b1', 'This year')));
    await flush();
    expect([notebook.calculating('b1'), text()]).toEqual([true, { type: 'text', text: 'Sales are up.' }]);
    releases[2](Response.json(of('b1', 'Last 7 days')));
    await Promise.all([first, second]);
    await flush();
    expect([notebook.calculating('b1'), text()]).toEqual([false, { type: 'text', text: 'Last 7 days' }]);
    expect(m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate')).toHaveLength(3);
  });

  it('calculates each block once when the period changes after every block has been calculated', async () => {
    const saved = { ...report(), blocks: [block('b1'), { ...block('b2'), position: 2 }] };
    const m = await setup(saved);
    m.answerBy({ '/api/reports/reports/period': [200, { ...saved, period: 'this_year' }], '/api/reports/blocks/recalculate': [200, block()] });
    await m.notebook.changePeriod({ period: 'this_year', period_from: null, period_to: null });
    const asked = m.sent().filter((call) => call.path === '/api/reports/blocks/recalculate').map((call) => (call.body as { id: string }).id);
    expect(asked).toEqual(['b1', 'b2', 'b1', 'b2']);
  });
});
