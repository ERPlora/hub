// «Sent» with «Undo» (EMAIL_INBOX-F27): the notice stays for the seconds left before the email leaves; at their end the
// page asks for it to leave; «Undo» before that takes it back and hands the draft back; one that left already, or one
// refused as it leaves, is said and comes back as a draft.
import * as shell from '@erplora/ui/shell';
import { toast, toastError } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import type { DraftOut } from '../operations/drafts';
import { useUndoSend } from './useUndoSend';

const SENT = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z', seconds_left: 10 };
const BACK = { id: 'd1', text: 'Hola', status: 'draft' } as DraftOut;

let undoable: ReturnType<typeof useUndoSend> | undefined;
const Host = defineComponent({
  setup() {
    undoable = useUndoSend();
    return () => h('div');
  },
});

async function setup(answers: Record<string, [number, unknown]> = {}) {
  const m = await mountInbox(Host, {
    api: ({ url }) => {
      const [status, body] = answers[new URL(url, 'http://a.localhost').pathname] ?? [200, BACK];
      return Response.json(body, { status });
    },
  });
  const undone = vi.fn();
  vi.mocked(toast).mockReturnValue('n1');
  const dismissed = vi.spyOn(shell, 'dismissToast').mockReturnValue(true);
  undoable!.undoable(SENT, undone);
  const paths = () => m.sent().map((call) => [call.path, call.body]);
  const action = () => vi.mocked(toast).mock.calls[0][0].action!;
  return { ...m, undone, paths, action, dismissed };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});

afterEach(() => vi.useRealTimers());

describe('useUndoSend', () => {
  it('says it was sent, with «Undo», for the seconds left', async () => {
    await setup();
    expect(vi.mocked(toast)).toHaveBeenCalledWith(expect.objectContaining({ message: 'Sent', tone: 'success', duration: 10_000 }));
    expect(vi.mocked(toast).mock.calls[0][0].action?.label).toBe('Undo');
  });

  it('asks for it to leave when the seconds end, and the notice goes', async () => {
    const s = await setup();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(s.paths()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1_100);
    await flush();
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/send-now', { id: 'd1' }]]);
    expect(s.dismissed).toHaveBeenCalledWith('n1');
    expect(s.undone).not.toHaveBeenCalled();
  });

  it('takes it back with «Undo» and hands the draft back; it no longer leaves', async () => {
    const s = await setup();
    s.action().run();
    await flush();
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/cancel', { id: 'd1' }]]);
    expect(s.undone).toHaveBeenCalledWith(BACK);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(s.paths()).toHaveLength(1);
  });

  it('says so when «Undo» comes once it left', async () => {
    const left = { error: { code: 'email_inbox.already_sent', message: 'This email has already left.' } };
    const s = await setup({ '/api/email_inbox/drafts/cancel': [409, left] });
    s.action().run();
    await flush();
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('This email has already left.');
    expect(s.undone).not.toHaveBeenCalled();
  });

  it('counts its seconds as the Hub says, whatever the device’s clock', async () => {
    vi.setSystemTime(new Date('2031-01-01T00:00:00Z'));
    await setup();
    expect(vi.mocked(toast)).toHaveBeenCalledWith(expect.objectContaining({ duration: 10_000 }));
  });

  it('says once that it did not leave and why, when the Hub brings it back as it leaves', async () => {
    const stopped = { left: false, message_id: null, conversation_id: null, reason: 'The account no longer accepts its password.' };
    const s = await setup({ '/api/email_inbox/drafts/send-now': [200, stopped] });
    await vi.advanceTimersByTimeAsync(10_100);
    await flush();
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/send-now']);
    expect(vi.mocked(toastError).mock.calls).toEqual([['The account no longer accepts its password.']]);
  });

  it('says once why when the person can no longer send it', async () => {
    const gone = { error: { code: 'email_inbox.draft_gone', message: 'This draft is no longer here.' } };
    const s = await setup({ '/api/email_inbox/drafts/send-now': [404, gone] });
    await vi.advanceTimersByTimeAsync(10_100);
    await flush();
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/send-now']);
    expect(vi.mocked(toastError).mock.calls).toEqual([['This draft is no longer here.']]);
  });

  it('takes it back from its conversation as from its notice: the notice goes and it no longer leaves', async () => {
    const s = await setup();
    await undoable!.undo('d1');
    await flush();
    expect(s.dismissed).toHaveBeenCalledWith('n1');
    await vi.advanceTimersByTimeAsync(11_000);
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/cancel', { id: 'd1' }]]);
    expect(s.undone).toHaveBeenCalledWith(BACK);
  });

  it('takes back one sent before a reload, which has no notice any more', async () => {
    const s = await setup();
    await undoable!.undo('d9');
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/cancel', { id: 'd9' }]]);
  });
});
