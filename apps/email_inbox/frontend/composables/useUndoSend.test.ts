// «Sent» with «Undo» (EMAIL_INBOX-F27): the notice stays for the seconds left before the email leaves; at their end the
// page asks for that send to leave; «Undo» before that takes it back and hands the draft back; one that left already,
// or one refused as it leaves, is said and comes back as a draft. An «Undo» that does not reach the Hub can be tried
// again while there is time, and the page then leaves the sending to the Hub.
import * as shell from '@erplora/ui/shell';
import { toast, toastError } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { flush, mountInbox } from '../__tests__/mount-inbox';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { useUndoSend } from './useUndoSend';

const SENT = { id: 'd1', conversation_id: 'c1', account_id: 'a1', send_at: '2026-12-03T12:00:10Z', seconds_left: 10, version: 2 };
const LEFT = { left: true, message_id: 'd1', conversation_id: 'c1', reason: '' };
const OFFLINE = () => Promise.reject(new TypeError('Failed to fetch'));
const ALREADY_LEFT = { error: { code: 'email_inbox.already_sent', message: 'This email has already left.' } };

type Answer = [number, unknown] | (() => Promise<Response>);
const BACK = { id: 'd1', text: 'Hola', status: 'draft' } as DraftOut;

let undoable: ReturnType<typeof useUndoSend> | undefined;
const Host = defineComponent({
  setup() {
    undoable = useUndoSend();
    return () => h('div');
  },
});

async function setup(answers: Record<string, Answer> = {}) {
  const m = await mountInbox(Host, {
    api: ({ url }) => {
      const path = new URL(url, 'http://a.localhost').pathname;
      const answer = answers[path] ?? [200, path.endsWith('send-now') ? LEFT : BACK];
      if (typeof answer === 'function') return answer();
      return Response.json(answer[1], { status: answer[0] });
    },
  });
  const undone = vi.fn();
  vi.mocked(toast).mockReturnValue('n1');
  const dismissed = vi.spyOn(shell, 'dismissToast').mockReturnValue(true);
  undoable!.undoable(SENT, undone);
  const paths = () => m.sent().map((call) => [call.path, call.body]);
  const action = () => vi.mocked(toast).mock.calls.at(-1)![0].action!;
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
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/send-now', { id: 'd1', version: 2 }]]);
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

  it('says so when «Undo» comes once it left, and the notice does not come back', async () => {
    const s = await setup({ '/api/email_inbox/drafts/cancel': [409, ALREADY_LEFT] });
    s.action().run();
    await flush();
    expect(vi.mocked(toastError).mock.calls).toEqual([['This email has already left.']]);
    expect(s.undone).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(11_000);
    expect([vi.mocked(toast).mock.calls.length, s.paths().length]).toEqual([1, 1]);
  });

  it('keeps «Undo» to try again while there is time when it does not reach the Hub', async () => {
    let offline = true;
    const s = await setup({ '/api/email_inbox/drafts/cancel': () => (offline ? OFFLINE() : Promise.resolve(Response.json(BACK))) });
    await vi.advanceTimersByTimeAsync(3_000);
    s.action().run();
    await flush();
    expect(vi.mocked(toastError)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(toast).mock.calls.at(-1)![0]).toMatchObject({ message: 'Sent', duration: 7_000, action: { label: 'Undo' } });
    offline = false;
    s.action().run();
    await flush();
    expect(s.undone).toHaveBeenCalledWith(BACK);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/cancel', '/api/email_inbox/drafts/cancel']);
  });

  it('leaves the sending to the Hub when the time ends after an «Undo» that did not reach it', async () => {
    const s = await setup({ '/api/email_inbox/drafts/cancel': OFFLINE });
    s.action().run();
    await flush();
    await vi.advanceTimersByTimeAsync(11_000);
    await flush();
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/cancel']);
    expect(s.dismissed).toHaveBeenCalled();
  });

  it('neither sends it nor asks twice while its «Undo» is on its way', async () => {
    let answer: (response: Response) => void = () => undefined;
    const held = () => new Promise<Response>((resolve) => (answer = resolve));
    const s = await setup({ '/api/email_inbox/drafts/cancel': held });
    s.action().run();
    await flush();
    await undoable!.undo('d1');
    await vi.advanceTimersByTimeAsync(11_000);
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/cancel']);
    answer(Response.json(BACK));
    await flush();
    expect(s.undone).toHaveBeenCalledWith(BACK);
    expect(s.paths()).toHaveLength(1);
  });

  it('when the time ends during an «Undo» that then does not reach the Hub, the Hub sends it', async () => {
    let answer: (response: Promise<Response>) => void = () => undefined;
    const held = () => new Promise<Response>((resolve) => (answer = resolve));
    const s = await setup({ '/api/email_inbox/drafts/cancel': held });
    await vi.advanceTimersByTimeAsync(9_000);
    s.action().run();
    await flush();
    await vi.advanceTimersByTimeAsync(2_000);
    answer(OFFLINE());
    await flush();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/cancel']);
    expect(vi.mocked(toast)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(toastError)).toHaveBeenCalledTimes(1);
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

  it('says once the real reason when its author lost the account meanwhile', async () => {
    const lost = { left: false, message_id: null, conversation_id: null, reason: 'Whoever wrote it no longer has access to citas@salon.example.' };
    const s = await setup({ '/api/email_inbox/drafts/send-now': [200, lost] });
    await vi.advanceTimersByTimeAsync(10_100);
    await flush();
    expect(s.paths().map(([path]) => path)).toEqual(['/api/email_inbox/drafts/send-now']);
    expect(vi.mocked(toastError).mock.calls).toEqual([['Whoever wrote it no longer has access to citas@salon.example.']]);
  });

  it('says nothing when that send is no longer the one on its way (sent again from another tab)', async () => {
    const stale = { left: false, message_id: null, conversation_id: null, reason: '' };
    const s = await setup({ '/api/email_inbox/drafts/send-now': [200, stale] });
    await vi.advanceTimersByTimeAsync(10_100);
    await flush();
    expect(s.paths()).toEqual([['/api/email_inbox/drafts/send-now', { id: 'd1', version: 2 }]]);
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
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
