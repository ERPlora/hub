// A save of a draft while the person keeps working (EMAIL_INBOX-F24): a file taken off during the save stays off, and
// the next save takes it off the Hub too; throwing the draft away during its first save throws away what that save
// kept.
import { describe, expect, it } from 'vitest';

import { onDraftClock, replyDraft, wait } from '../__tests__/draft-host';
import { draftOut } from '../__tests__/draft-out';

onDraftClock();

/** A save the test lets through when it says so. */
function heldSave(answer: unknown) {
  let release: () => void = () => undefined;
  const held = () => new Promise<Response>((resolve) => (release = () => resolve(Response.json(answer))));
  return { held, release: () => release() };
}

const MENU = { id: 'f1', name: 'menu.pdf', content_type: 'application/pdf', size: 4, forwarded: false };

const MB = 1024 * 1024;
const TOO_HEAVY = 'The attachments may weigh 25 MB at most.';
/** What the Hub answers a save whose body passes what its route reads. */
const REQUEST_TOO_HEAVY = { error: { code: 'payload_too_large', message: 'The request may weigh 34 MB at most.' } };
const BROKEN = { error: { code: 'server_error', message: 'Something went wrong.' } };

/** A file picked in the composer that weighs ``size`` bytes, without filling them. */
function picked(name: string, size: number): File {
  const file = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

const kept = (size: number, forwarded: boolean) => ({ ...MENU, size, forwarded });

/** A change the Hub refuses with ``answer``, then undone: nothing is left unsaved. */
async function refusedThenUndone(answer: [number, unknown], start = draftOut()) {
  const s = await replyDraft({ '/api/email_inbox/drafts/save': answer }, start);
  s.it.form.value.text = 'Hola, Lucía';
  await wait(2100);
  s.it.form.value.text = 'Hola';
  await wait(10);
  return s;
}

describe('draftSave', () => {
  it('keeps a file off that was taken off while a save was on its way, and takes it off the Hub after', async () => {
    const save = heldSave(draftOut({ text: 'Hola, Lucía', version: 2, attachments: [MENU] }));
    const s = await replyDraft({ '/api/email_inbox/drafts/save': save.held }, draftOut({ attachments: [MENU] }));
    s.it.form.value.text = 'Hola, Lucía';
    await wait(2100);
    s.it.removeFile('f1');
    save.release();
    await wait(10);
    expect(s.it.files.value).toEqual([]);
    await wait(2100);
    expect(s.calls('save').at(-1)?.body).toMatchObject({ kept_files: [] });
  });

  it('throws away what the first save kept when the draft is thrown away during it', async () => {
    const save = heldSave(draftOut({ id: 'd7' }));
    const s = await replyDraft({ '/api/email_inbox/drafts/save': save.held });
    s.it.form.value.text = 'Hola';
    await wait(2100);
    const discarding = s.it.discard();
    save.release();
    await discarding;
    await wait(10);
    expect(s.calls('discard').map((call) => call.body)).toEqual([{ id: 'd7' }]);
    expect(s.it.form.value.text).toBe('');
  });

  it('says the attachments may weigh 25 MB, without sending them, when the picked files weigh more', async () => {
    const s = await replyDraft({ '/api/email_inbox/drafts/save': [413, REQUEST_TOO_HEAVY] }, draftOut());
    s.it.addFiles([picked('planos.pdf', 27_298_820)]);
    await wait(2100);
    expect(s.it.state.value).toBe('failed');
    expect(await s.it.send()).toBeNull();
    expect([s.it.error.value, s.calls('save')]).toEqual([TOO_HEAVY, []]);
  });

  it.each([
    ['says the draft is kept again', draftOut(), 'saved'],
    ['says nothing of a draft never kept', null, undefined],
  ])('%s, without the refusal, once the heavy file is taken off', async (_case, start, state) => {
    const s = await replyDraft({}, start);
    s.it.addFiles([picked('planos.pdf', 27_298_820)]);
    await wait(2100);
    await s.it.send();
    s.it.removeFile(s.it.files.value[0].key);
    await wait(10);
    expect([s.it.state.value, s.it.error.value, s.calls('save').length]).toEqual([state, '', 0]);
  });

  it('still says the save failed when the draft kept is another one, even with nothing left unsaved', async () => {
    const changed = { error: { code: 'email_inbox.draft_changed', message: 'This draft was changed in another tab.' } };
    const s = await refusedThenUndone([409, changed]);
    expect([s.it.state.value, s.it.conflict.value]).toEqual(['failed', 'This draft was changed in another tab.']);
  });

  it('keeps why the draft came back from its way when a save that failed is undone', async () => {
    const s = await refusedThenUndone([500, BROKEN], draftOut({ error: 'Mailbox full.' }));
    expect([s.it.state.value, s.it.error.value]).toEqual(['saved', 'Mailbox full.']);
  });

  it('still says the save failed while an emptied draft could not be thrown away, tries again, and never sends it', async () => {
    const s = await replyDraft({ '/api/email_inbox/drafts/discard': [500, BROKEN] }, draftOut());
    s.it.form.value.text = '';
    await wait(2100);
    s.it.form.value.text = 'a';
    await wait(10);
    s.it.form.value.text = '';
    await wait(2100);
    expect([s.it.state.value, s.it.holding.value, s.calls('discard').length]).toEqual(['failed', true, 2]);
    expect(await s.it.send()).toBeNull();
    expect([s.it.error.value, s.calls('send')]).toEqual(['Something went wrong.', []]);
  });

  it.each([
    ['keeps 25 MB to the byte', [kept(25 * MB - 1, false)], 1, 'saved', 1],
    ['refuses a byte over 25 MB, counting the files the draft keeps', [kept(25 * MB - 1, false)], 2, 'failed', 0],
    ['leaves the files of the email it forwards to the send, as the Hub does', [kept(25 * MB, true)], 1, 'saved', 1],
  ])('%s', async (_case, attachments, size, state, saves) => {
    const s = await replyDraft({}, draftOut({ attachments }));
    s.it.addFiles([picked('nota.pdf', size)]);
    await wait(2100);
    expect([s.it.state.value, s.calls('save').length]).toEqual([state, saves]);
  });
});
