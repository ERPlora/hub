// What the assistant of the browser says is what its model reads: an amount in its currency and a day by its name, and
// what the model sends back as it read it reaches the API as the API takes it.
import type { AssistantPageTool, Decision, pageReply } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { datumWords } from '../__tests__/datum-words';
import { OWNER } from '../__tests__/mount-base';
import { OPERATIONS_INDEX } from '../__tests__/operations-index';
import { pageCall } from '../__tests__/page-call';
import { AMOUNTS_IN_CENTS } from './assistant-answer';
import { assistantBrowser } from './assistant-browser';

const ME: SessionMe = { ...OWNER, language: 'es', menu: [], apps: [{ label: 'demo', state: 'on' }] };
const BUSINESS = { timezone: 'Europe/Madrid' };
const MONEY = { currency: 'EUR', decimals: 2 };

const call = vi.fn();
const words = vi.fn();
const checked = vi.fn();
/** The page asks apart for the index, and before the card for the words of the operation and what is known against it;
 *  the rest is `call`. */
const BEFORE: Record<string, typeof call> = {
  'base.operation.words': words,
  'base.operation.index': vi.fn(async () => ({ index: OPERATIONS_INDEX })),
  'base.operation.check': checked,
};
const api = { call: (operation: string, input: unknown) => (BEFORE[operation] ?? call)(operation, input) };
const subscribe: LiveClient['stream']['subscribe'] = (_op, _params, listener) => {
  listener({ type: 'result', data: BUSINESS, rev: 1 });
  return Object.assign(() => undefined, { id: 's1' });
};
const client = { api, stream: { subscribe } } as unknown as LiveClient;
const confirm = async (): Promise<Decision> => ({ call_id: 'p1', accepted: true });

/** What the tool `name` of one assistant answers the model. */
function assistant() {
  const tools = assistantBrowser(assistantPage(() => ME)).tools(client);
  return async (name: string, args: Record<string, unknown>) => {
    const tool = tools.find((offered) => offered.name === name) as AssistantPageTool;
    const reply = await tool.run(args, new AbortController().signal, pageCall({ confirm }));
    return (reply as ReturnType<typeof pageReply>).parts.answer;
  };
}

beforeEach(() => {
  document.documentElement.lang = 'es';
  call.mockReset().mockResolvedValue({ rows: [{ price: 2500, day_of_week: 2, start_date: '2027-01-13' }] });
  words.mockReset().mockResolvedValue({ risk: 'normal', fields: {}, answer: { 'rows.price': 'money', 'rows.day_of_week': 'weekday' }, money: MONEY });
  checked.mockReset().mockResolvedValue({ refused: null });
});
afterEach(() => void (document.documentElement.lang = ''));

const LIST = { operation: 'demo.item.list' };
const TOLD = { rows: [{ price: '25,00\u00a0€', day_of_week: '2 (Wed)', start_date: '2027-01-13 (Wed)' }] };

describe('what the model reads', () => {
  it('of a read has its amounts in their currency and its days by their names', async () => {
    expect(await assistant()('hub_read', LIST)).toEqual({ operation: 'demo.item.list', result: TOLD });
    expect(words).toHaveBeenCalledExactlyOnceWith('base.operation.words', { operation: 'demo.item.list' });
  });

  it('of a write has them too', async () => {
    const answer = await assistant()('hub_write', { operation: 'demo.item.create', input: {}, summary: 'Un artículo' });
    expect(answer).toEqual({ operation: 'demo.item.create', result: TOLD });
  });

  it('asks once where the amounts of an operation are, and again only when it could not know', async () => {
    const use = assistant();
    words.mockRejectedValueOnce(new Error('offline'));
    expect(await use('hub_read', LIST)).toMatchObject({ result: { rows: [{ price: 2500 }] }, note: AMOUNTS_IN_CENTS });
    expect(await use('hub_read', LIST)).toMatchObject({ result: TOLD });
    await use('hub_read', LIST);
    expect(words).toHaveBeenCalledTimes(2);
  });
});

describe('what the model sends', () => {
  it('on a day that is not the one of its date is not done, nor shown to the person', async () => {
    const asked = vi.fn();
    const tools = assistantBrowser(assistantPage(() => ME)).tools(client);
    const write = tools.find((offered) => offered.name === 'hub_write') as AssistantPageTool;
    const task = { operation: 'demo.item.create', input: { due_date: '2026-01-01 (Fri)' }, summary: 'Una tarea para mañana' };
    await expect(write.run(task, new AbortController().signal, pageCall({ confirm: asked }))).rejects.toThrow('2026-01-01 is a Thu, not a Fri');
    expect(asked).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
  });

  it('as it read it goes to the API as a date and a number', async () => {
    const use = assistant();
    await use('hub_read', { ...LIST, input: { date: '2027-01-13 (Wed)' } });
    await use('hub_write', { operation: 'demo.item.create', input: { day_of_week: '2 (Wed)' }, summary: 'Un artículo' });
    expect(call.mock.calls).toEqual([['demo.item.list', { date: '2027-01-13' }], ['demo.item.create', { day_of_week: 2 }]]);
    expect(checked).toHaveBeenCalledWith('base.operation.check', { operation: 'demo.item.create', input: { day_of_week: 2 } });
  });
});

describe('a value of a closed list', () => {
  const STAGE = { risk: 'normal', fields: { lifecycle_stage: datumWords('Etapa', { options: { lead: 'Contacto' } }) }, answer: {}, names: { 'rows.lifecycle_stage': { lead: 'Contacto' } }, money: MONEY };

  it('is read by the model by its name, never by its code', async () => {
    words.mockResolvedValue(STAGE);
    call.mockResolvedValue({ rows: [{ name: 'Lucía Gómez', lifecycle_stage: 'lead' }] });
    expect(await assistant()('hub_read', LIST)).toEqual({ operation: 'demo.item.list', result: { rows: [{ name: 'Lucía Gómez', lifecycle_stage: 'Contacto' }] } });
  });

  it('that the model gives back by its name reaches the check, the card and the API as its code', async () => {
    words.mockResolvedValue(STAGE);
    const use = assistant();
    await use('hub_read', { ...LIST, input: { lifecycle_stage: 'Contacto' } });
    await use('hub_write', { operation: 'demo.item.create', input: { lifecycle_stage: 'Contacto' }, summary: 'Una clienta' });
    expect(call.mock.calls).toEqual([['demo.item.list', { lifecycle_stage: 'lead' }], ['demo.item.create', { lifecycle_stage: 'lead' }]]);
    expect(checked).toHaveBeenCalledWith('base.operation.check', { operation: 'demo.item.create', input: { lifecycle_stage: 'lead' } });
  });
});
