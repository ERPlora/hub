// How a reply answers (EMAIL_INBOX-F12, F31): what the Hub is asked when the person picks Reply or Reply all, or answers
// another email of the thread; it is asked every time the person picks one, and the Hub works out whom it goes to.
import { describe, expect, it } from 'vitest';

import { askFor } from './answering';

describe('askFor', () => {
  it('asks a reply to all with everyone else in copy, and a plain reply with nobody in copy', () => {
    expect(askFor('replyAll')).toEqual({ reply_all: true, cc: null });
    expect(askFor('reply')).toEqual({ reply_all: false, cc: [] });
  });

  it('answers another email of the thread, going to whom that one asks', () => {
    expect(askFor('reply', 'm2')).toEqual({ answers_id: 'm2', to: null, reply_all: false, cc: [] });
    expect(askFor('replyAll', 'm1')).toEqual({ answers_id: 'm1', to: null, reply_all: true, cc: null });
  });
});
