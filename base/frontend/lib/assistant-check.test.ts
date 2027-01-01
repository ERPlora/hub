// What a write would refuse is known before its card: the person never confirms what the Hub was going to say no to.
import { type AssistantCard, type AssistantPageTool, pageReply } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { OWNER } from '../__tests__/mount-base';
import { OPERATIONS_INDEX } from '../__tests__/operations-index';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const CLOSED = { outcome: 'error', code: 'reservation.outside_schedule', message: 'A esa hora el negocio está cerrado.', fields: { time: 'A esa hora el negocio está cerrado.' }, approved_as: null };
const NOT_THEIRS = { outcome: 'refused', code: 'permission_denied', message: 'No tienes permiso para «Anular una venta».', fields: null, approved_as: null };
const create = { operation: 'demo.item.create', input: { name: 'Mesa 4' }, summary: 'La mesa 4' };

const asked = vi.fn();
const check = vi.fn();
let cards: AssistantCard[];
const client = {
  api: {
    call: async (operation: string, input: unknown) => {
      if (operation === 'base.operation.check') return check(input);
      if (operation === 'base.operation.preview') return { preview: null };
      if (operation === 'base.operation.index') return { index: OPERATIONS_INDEX };
      return operation === 'base.operation.words' ? { risk: 'normal', fields: {} } : asked(operation, input);
    },
  },
  stream: { subscribe: () => Object.assign(() => undefined, { id: 's1' }) },
} as unknown as LiveClient;

/** The writes of one assistant, the person saying yes to every card. */
function assistant() {
  const page = assistantPage(() => ({ ...OWNER, apps: [{ label: 'demo', state: 'on' }] }));
  const tool = assistantBrowser(page).tools(client).find(({ name }) => name === 'hub_write') as AssistantPageTool;
  const confirm = async (card: AssistantCard) => (cards.push(card), { call_id: 'p1', accepted: true });
  return async (args: Record<string, unknown>, files = pageCall().files) =>
    ((await tool.run(args, new AbortController().signal, pageCall({ confirm, files }))) as ReturnType<typeof pageReply>).parts;
}

const write = (args: Record<string, unknown> = create, files = pageCall().files) => assistant()(args, files);

beforeEach(() => {
  cards = [];
  asked.mockReset().mockResolvedValue({ id: 'i1' });
  check.mockReset().mockResolvedValue({ refused: null });
  document.documentElement.lang = 'es';
});
afterEach(() => {
  forgetHubHome();
  document.documentElement.lang = '';
});

describe('a write the server would refuse', () => {
  it('shows no card, runs nothing and leaves no receipt: the model hears why', async () => {
    check.mockResolvedValue({ refused: CLOSED });
    const { answer, ran } = await write();
    expect([cards, asked.mock.calls, ran]).toEqual([[], [], undefined]);
    expect(answer).toEqual({
      error: { code: CLOSED.code, message: CLOSED.message, fields: CLOSED.fields },
      card_shown: false,
      note: expect.stringContaining('This write did nothing.'),
    });
  });

  it('because the person may not do it shows no card either, and its receipt says so', async () => {
    check.mockResolvedValue({ refused: NOT_THEIRS });
    const { answer, ran } = await write();
    expect([cards, asked.mock.calls]).toEqual([[], []]);
    expect(answer).toEqual({ error: { code: NOT_THEIRS.code, message: NOT_THEIRS.message }, card_shown: false });
    expect(ran?.outcome).toBe('refused');
  });

  it('that a manager may approve sends the model to the write that asks for it, and the person is told of no refusal', async () => {
    check.mockResolvedValue({ refused: { ...NOT_THEIRS, approved_as: 'demo.item.create_approved' } });
    const { answer, ran } = await write();
    expect([cards, asked.mock.calls, ran]).toEqual([[], [], undefined]);
    expect(answer).toMatchObject({ error: { code: 'permission_denied' }, note: expect.stringContaining('`demo.item.create_approved`') });
  });
});

describe('what is asked before the card', () => {
  it('is the write with the very data it will run with: its key and its file included', async () => {
    embedHubHome({ attempt_keys: { 'demo.item.create': ['attempt_key'] } });
    await write({ ...create, input: { photo: { $attachment: 'mesa.png' } } }, [{ name: 'mesa.png', mime: 'image/png', data: 'iVBORw0x' }]);
    const input = asked.mock.calls[0][1];
    expect(input).toEqual({ photo: 'iVBORw0x', attempt_key: expect.any(String) });
    expect(check).toHaveBeenCalledExactlyOnceWith({ operation: 'demo.item.create', input });
    expect(cards).toHaveLength(1);
  });

  it('is nothing for a write sent again after its answer was lost, which may be made: the server answers with it', async () => {
    embedHubHome({ attempt_keys: { 'demo.item.create': ['attempt_key'] } });
    asked.mockRejectedValueOnce(new ApiError(0, 'network_error', 'Failed to fetch'));
    const send = assistant();
    await send(create);
    check.mockResolvedValue({ refused: { ...CLOSED, code: 'reservation.table_taken' } });
    const { ran } = await send(create);
    expect([check.mock.calls.length, ran?.outcome]).toEqual([1, 'ok']);
  });

  it('is asked again for a write that was refused before its card', async () => {
    embedHubHome({ attempt_keys: { 'demo.item.create': ['attempt_key'] } });
    check.mockResolvedValue({ refused: CLOSED });
    const send = assistant();
    await send(create);
    await send(create);
    expect([check.mock.calls.length, cards.length]).toEqual([2, 0]);
  });

  it('keeps nobody from the card when it cannot be known: the write itself answers', async () => {
    check.mockRejectedValue(new ApiError(0, 'network_error', 'Failed to fetch'));
    const { ran } = await write();
    expect([cards.length, ran?.outcome]).toEqual([1, 'ok']);
  });
});
