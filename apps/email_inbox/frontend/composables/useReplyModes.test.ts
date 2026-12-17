// The ways a composer writes (EMAIL_INBOX-F12, F17, F31, F32): it shows what its draft is (a reply to all as its draft
// says, the folded line opening that same way); only the person, picking Reply or Reply all on purpose, changes whom it
// goes to, and that is asked of the Hub every time; leaving the note, reopening the folded line or taking up a draft
// never does. Forward hands the email to the page. A draft a button started and left as it was goes when the composer
// does.
import { describe, expect, it, vi } from 'vitest';
import { computed, defineComponent, h, ref, shallowRef } from 'vue';

import { mountInbox, message } from '../__tests__/mount-inbox';
import { draftOut } from '../__tests__/draft-out';
import { startingForm } from '../lib/draftForm';
import type { DraftOut } from '../operations/drafts';
import { useReplyModes } from './useReplyModes';

function fakeDraft(mine: DraftOut | null = null) {
  const form = ref(startingForm([]));
  return {
    mine: shallowRef(mine),
    other: shallowRef<DraftOut | null>(null),
    onItsWay: shallowRef<DraftOut | null>(null),
    ready: ref(true),
    dirty: computed(() => false),
    form,
    files: computed(() => [] as { key: string }[]),
    request: vi.fn(async () => true),
    discard: vi.fn(async () => undefined),
  };
}

async function setup(options: { mine?: DraftOut | null; forward?: boolean } = {}) {
  const draft = fakeDraft(options.mine ?? null);
  const onForward = vi.fn();
  const onReply = vi.fn();
  const open = ref(false);
  let modes: ReturnType<typeof useReplyModes> | undefined;
  const Host = defineComponent({
    setup() {
      modes = useReplyModes({
        draft: draft as never,
        reply: !options.forward,
        forwardOf: () => (options.forward ? message({ id: 'm9' }) : undefined),
        answered: () => message({ id: 'm1' }),
        open,
        onForward,
        onReply,
      });
      return () => h('div');
    },
  });
  const m = await mountInbox(Host);
  return { ...m, it: modes!, draft, onForward, onReply, open };
}

describe('useReplyModes', () => {
  it('shows a reply to all as its draft says, the folded line opening it', async () => {
    const s = await setup({ mine: draftOut({ reply_all: true }) });
    expect(s.it.mode.value).toBe('replyAll');
    expect(s.it.modes.value.map((one) => one.value)).toEqual(['replyAll', 'reply', 'forward', 'note']);
  });

  it('asks the Hub each time the person picks the other way, also once the draft before has gone', async () => {
    const s = await setup({ mine: draftOut({ reply_all: true }) });
    s.it.mode.value = 'reply';
    s.draft.mine.value = null;
    s.it.mode.value = 'replyAll';
    expect(s.draft.request.mock.calls).toEqual([[{ reply_all: false, cc: [] }], [{ reply_all: true, cc: null }]]);
  });

  it('asks nothing when the folded line or the note go back to the way it already is', async () => {
    const s = await setup({ mine: draftOut({ reply_all: true }) });
    s.it.mode.value = 'note';
    expect(s.it.mode.value).toBe('note');
    s.it.mode.value = 'replyAll';
    expect([s.it.mode.value, s.draft.request.mock.calls.length]).toEqual(['replyAll', 0]);
  });

  it('hands the email it answers to the page for Forward, and a forward goes back to a reply through the page', async () => {
    const s = await setup();
    s.it.mode.value = 'forward';
    expect([s.onForward.mock.calls[0][0].id, s.it.mode.value]).toEqual(['m1', 'reply']);
    const f = await setup({ forward: true });
    f.it.mode.value = 'replyAll';
    expect([f.onReply.mock.calls, f.it.mode.value]).toEqual([[['replyAll']], 'forward']);
  });

  it('answers from the page every time, opening the composer, and another email of the thread too', async () => {
    const s = await setup();
    await s.it.answer('reply');
    await s.it.answer('reply', 'm7');
    expect(s.draft.request.mock.calls).toEqual([[{ reply_all: false, cc: [] }], [{ answers_id: 'm7', to: null, reply_all: false, cc: [] }]]);
    expect(s.open.value).toBe(true);
  });

  it('throws away on leaving a draft a button started and left as it was, and keeps one the person changed', async () => {
    const left = await setup();
    await left.it.answer('replyAll');
    left.draft.mine.value = draftOut({ reply_all: true });
    left.wrapper.unmount();
    expect(left.draft.discard).toHaveBeenCalledTimes(1);
    const changed = await setup();
    await changed.it.answer('replyAll');
    changed.draft.mine.value = draftOut({ reply_all: true });
    changed.draft.form.value = { ...changed.draft.form.value, bcc: [{ address: 'jefa@salon.example', name: '' }] };
    changed.wrapper.unmount();
    expect(changed.draft.discard).not.toHaveBeenCalled();
  });
});
