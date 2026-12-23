// A save of a draft while the person keeps working (EMAIL_INBOX-F24): a file taken off during the save stays off, and
// the next save takes it off the Hub too; files over the 25 MB of an email are refused before they are sent; throwing
// the draft away during its first save throws away what that save kept.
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

  it('refuses files over 25 MB together without sending them, and sending says the limit', async () => {
    const s = await replyDraft({}, draftOut({ attachments: [{ ...MENU, size: 20 * 1024 * 1024 }] }));
    const scan = new File(['x'], 'scan.pdf', { type: 'application/pdf' });
    Object.defineProperty(scan, 'size', { value: 5 * 1024 * 1024 + 1 });
    s.it.addFiles([scan]);
    await wait(2100);
    expect(s.calls('save')).toEqual([]);
    expect(s.it.state.value).toBe('failed');
    expect(await s.it.send()).toBeNull();
    expect(s.it.error.value).toBe('The attachments may weigh 25 MB at most.');
    expect(s.calls('save')).toEqual([]);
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
});
