import { toastError } from '@erplora/ui/shell';
import { defineComponent, shallowRef } from 'vue';
import { describe, expect, it } from 'vitest';

import { type Answers, flush, mountReports } from '../__tests__/mount-reports';
import { SOURCES } from '../__tests__/fixtures';
import type { SourceInfoOut } from '../../../../frontend/generated/operation-types/reports';
import { useNotebookSuggestions } from './useNotebookSuggestions';

const CUSTOMERS: SourceInfoOut = { key: 'customers', label: 'Customers', operation: 'customers.customer.list', dated: false, columns: ['name'] };
const INVOICES: SourceInfoOut = { key: 'invoices', label: 'Invoices', operation: 'invoice.invoice.list', dated: true, columns: ['total'] };
const ALL = [...SOURCES, CUSTOMERS, INVOICES];

type Host = { suggestions: string[] };

/** The suggestions of a notebook opened with `starting` (`undefined` until the report is read) by someone who may ask. */
async function setup(starting: { key: string }[] | undefined, options: { canAsk?: boolean; answers?: Answers; locale?: 'en' | 'es' } = {}) {
  const sources = shallowRef(starting);
  const Host = defineComponent({
    setup: () => ({ suggestions: useNotebookSuggestions(() => sources.value, () => options.canAsk ?? true) }),
    template: '<div />',
  });
  const m = await mountReports(Host, {
    locale: options.locale,
    answers: { '/api/reports/sources': [200, { sources: ALL }], ...options.answers },
  });
  await flush();
  const read = () => m.sent().filter((call) => call.path === '/api/reports/sources');
  return { ...m, sources, read, host: () => (m.wrapper.vm as unknown as Host).suggestions };
}

describe('useNotebookSuggestions', () => {
  it('opened without data, suggests three questions of all the data the person can see', async () => {
    const m = await setup([]);
    expect(m.host()).toEqual([
      'How much did I sell this month?',
      'Which products sell the most and which the least?',
      'At what times do I sell most?',
    ]);
    expect(m.read()).toHaveLength(1);
  });

  it('suggests only the questions of the data the person sees', async () => {
    const m = await setup([], { answers: { '/api/reports/sources': [200, { sources: [SOURCES[2], CUSTOMERS] }] } });
    expect(m.host()).toEqual(['Which products are most expensive?', 'How many customers do I have?']);
  });

  it('opened from a list, suggests the questions for its data and reads nothing more', async () => {
    const m = await setup([{ key: 'sales' }]);
    expect(m.host()).toEqual(['How much did I sell this month?', 'At what times do I sell most?']);
    expect(m.read()).toEqual([]);
  });

  it('opened from a list without questions of its own, suggests one that any data answers', async () => {
    const expenses = [{ key: 'expense.expense.list' }];
    expect((await setup(expenses)).host()).toEqual(['Summarize this data']);
    expect((await setup(expenses, { locale: 'es' })).host()).toEqual(['Resume estos datos']);
  });

  it('waits for the report before reading what the person can see', async () => {
    const m = await setup(undefined);
    expect([m.host(), m.read()]).toEqual([[], []]);
    m.sources.value = [];
    await flush();
    expect(m.host()).toHaveLength(3);
    expect(m.read()).toHaveLength(1);
  });

  it('reads nothing for someone who cannot ask', async () => {
    const m = await setup([], { canAsk: false });
    expect([m.host(), m.read()]).toEqual([[], []]);
  });

  it('says why the data could not be read and suggests nothing', async () => {
    const m = await setup([], { answers: { '/api/reports/sources': [500, { error: { code: 'server_error', message: 'Down' } }] } });
    expect(m.host()).toEqual([]);
    expect(toastError).toHaveBeenCalledWith('The action could not be completed: Down');
  });

  it('speaks Spanish', async () => {
    const m = await setup([], { locale: 'es' });
    expect(m.host()).toEqual(['¿Cuánto vendí este mes?', '¿Qué productos se venden más y cuáles menos?', '¿A qué horas vendo más?']);
  });
});
