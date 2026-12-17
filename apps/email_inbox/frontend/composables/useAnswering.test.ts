// How a reply answers (EMAIL_INBOX-F12, F31): to whom the email it answers asks, or to everyone it went to, and which
// email of the thread; each change is asked of the Hub at once, which works out whom the reply goes to.
import { describe, expect, it, vi } from 'vitest';

import { useAnswering } from './useAnswering';

function answering() {
  const request = vi.fn(async () => true);
  return { request, it: useAnswering(request) };
}

describe('useAnswering', () => {
  it('asks a reply to all with everyone else in copy, and back to a plain reply with nobody in copy', async () => {
    const a = answering();
    await a.it.answer('replyAll');
    await a.it.answer('reply');
    expect(a.request.mock.calls).toEqual([[{ reply_all: true, cc: null }], [{ cc: [] }]]);
    expect(a.it.toAll.value).toBe(false);
  });

  it('asks nothing when it already answers that way', async () => {
    const a = answering();
    await a.it.answer('reply');
    await a.it.answer('replyAll');
    await a.it.answer('replyAll');
    expect(a.request).toHaveBeenCalledTimes(1);
  });

  it('answers another email of the thread, going to whom that one asks', async () => {
    const a = answering();
    await a.it.answer('reply', 'm2');
    await a.it.answer('replyAll', 'm1');
    expect(a.request.mock.calls).toEqual([
      [{ answers_id: 'm2', to: null, cc: [] }],
      [{ answers_id: 'm1', to: null, reply_all: true, cc: null }],
    ]);
  });
});
