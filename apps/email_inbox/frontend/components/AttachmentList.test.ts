// The files of an email (EMAIL_INBOX-F10): each with its name and its size; a tap asks the Hub for it, which brings it
// from the mailbox at that moment, and opens it; if it cannot, why, under the files.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, flush, mountInbox, words } from '../__tests__/mount-inbox';
import AttachmentList from './AttachmentList.vue';

const FILES = [
  { id: 'f1', name: 'presupuesto.pdf', content_type: 'application/pdf', size: 86016, content_id: '' },
  { id: 'f2', name: 'fotos.zip', content_type: 'application/zip', size: 2_400_000, content_id: '' },
];

afterEach(() => vi.restoreAllMocks());

async function mountList(answer: [number, unknown]) {
  return mountInbox(AttachmentList, {
    props: { conversationId: 'c1', files: FILES },
    api: () => Response.json(answer[1], { status: answer[0] }),
  });
}

describe('AttachmentList', () => {
  it('names each file with its size', async () => {
    const { find } = await mountList([200, {}]);
    expect(words(find('email-inbox-file-f1').element)).toBe('presupuesto.pdf 84 KB');
    expect(words(find('email-inbox-file-f2').element)).toBe('fotos.zip 2.3 MB');
    expect(find('email-inbox-file-f1').attributes('aria-label')).toBe('Open presupuesto.pdf');
  });

  it('asks the Hub for the file of this conversation and opens it', async () => {
    const tab = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:hub/9');
    const m = await mountList([200, { filename: 'presupuesto.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF') }]);
    await click(m.find('email-inbox-file-f1').element);
    await flush();
    expect(m.sent()).toEqual([
      { method: 'POST', path: '/api/email_inbox/attachments/fetch', query: {}, body: { conversation_id: 'c1', attachment_id: 'f1' } },
    ]);
    expect(tab.location.href).toBe('blob:hub/9');
  });

  it('says why a file could not be opened, under the files', async () => {
    vi.spyOn(window, 'open').mockReturnValue({ location: { href: '' }, close: vi.fn() } as unknown as Window);
    const m = await mountList([404, { error: { code: 'email_inbox.attachment_gone', message: 'This email is no longer in the mailbox.' } }]);
    await click(m.find('email-inbox-file-f1').element);
    await flush();
    await flush();
    expect(m.find('email-inbox-file-error').text()).toContain('This email is no longer in the mailbox.');
  });
});
