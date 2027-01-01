// A text the assistant left in a box of the screen for the person to send, and then sent itself with a write after the
// person's yes, leaves the box empty, as the screen's own Send does; a write said no to, or failed, leaves it.
import type { AssistantPageTool, Decision } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { assistantPage } from '../__tests__/assistant-page';
import { OWNER } from '../__tests__/mount-base';
import { OPERATIONS_INDEX } from '../__tests__/operations-index';
import { pageCall } from '../__tests__/page-call';
import { assistantBrowser } from './assistant-browser';

const ME: SessionMe = { ...OWNER, language: 'es', menu: [], apps: [{ label: 'demo', state: 'on' }] };
const TEXT = 'El aparcamiento está en la plaza de enfrente.';
const SEND = { operation: 'demo.item.create', input: { name: TEXT }, summary: 'Mandar el mensaje' };

const call = vi.fn();
/** The card asks the server for the words of the operation and what is known against it; the write itself is `call`. */
const APART: Record<string, unknown> = {
  'base.operation.words': { fields: {}, answer: {} },
  'base.operation.index': { index: OPERATIONS_INDEX },
  'base.operation.check': { refused: null },
};
const api = { call: (operation: string, input: unknown) => (operation in APART ? Promise.resolve(APART[operation]) : call(operation, input)) };
const subscribe: LiveClient['stream']['subscribe'] = () => Object.assign(() => undefined, { id: 's1' });
const client = { api, stream: { subscribe } } as unknown as LiveClient;

/** The tools of one assistant, the person answering `accepted` to every card. */
function assistant(accepted: boolean) {
  const tools = assistantBrowser(assistantPage(() => ME)).tools(client);
  const confirm = async (): Promise<Decision> => ({ call_id: 'p1', accepted });
  return (name: string, args: Record<string, unknown>) =>
    (tools.find((offered) => offered.name === name) as AssistantPageTool).run(args, new AbortController().signal, pageCall({ confirm }));
}

const box = () => document.querySelector('textarea')!;

/** The box written by the assistant, then the write that sends its text. */
async function writtenThenSent(accepted: boolean): Promise<void> {
  const use = assistant(accepted);
  await use('screen_read', {});
  await use('screen_fill', { fields: [{ field: 1, value: TEXT }] });
  expect(box().value).toBe(TEXT);
  await use('hub_write', SEND);
}

beforeEach(() => {
  call.mockReset();
  document.body.innerHTML =
    '<ion-app><ion-router-outlet><div class="ion-page"><textarea aria-label="Write a message"></textarea></div></ion-router-outlet></ion-app>';
});
afterEach(() => {
  document.body.innerHTML = '';
});

describe('a box the assistant wrote, whose text it sends with a write', () => {
  it('is emptied once the write has run', async () => {
    call.mockResolvedValue({ id: 'm1' });
    await writtenThenSent(true);
    expect(box().value).toBe('');
  });

  it('keeps its text when the person says no to the card', async () => {
    await writtenThenSent(false);
    expect(call).not.toHaveBeenCalled();
    expect(box().value).toBe(TEXT);
  });

  it('keeps its text when the write fails', async () => {
    call.mockRejectedValue(new ApiError(400, 'invalid', 'No.'));
    await writtenThenSent(true);
    expect(box().value).toBe(TEXT);
  });
});
