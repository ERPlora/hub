// The files of a conversation, which the chat page (through the public door) and the team's window (through the team's
// own read) bring from the business's file store: the photos and videos as soon as their message is on screen, shown
// once they came; any other file when it is opened, as the page opens one (the team's window in the installed app too,
// the customer's page in a browser), and what failed is said where the page says it. What already came opens where the
// page shows it, if it does, and through its link in the browser if not.
import { ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import type { SupportChatAttachment, SupportChatMessage } from '../lib/ui-parts';
import type { AttachmentOut } from '../../../../frontend/generated/operation-types/chat';
import { type AttachmentDeps, useAttachments } from './useAttachments';

const PHOTO = { id: 'a1', name: 'color.jpg', content_type: 'image/jpeg', size: 1200 };
const VIDEO = { id: 'a2', name: 'pelo.mp4', content_type: 'video/mp4', size: 9000 };
const PDF = { id: 'a3', name: 'cuidados.pdf', content_type: 'application/pdf', size: 184_000 };
const GONE = new ApiError(404, 'email_inbox.attachment_gone', 'This file is no longer available.');

function message(id: string, attachments: SupportChatMessage['attachments']): SupportChatMessage {
  return { id, author: 'customer', author_name: '', text: '', created_at: '2030-03-05T10:00:00Z', attachments };
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
  await nextTick();
};

function setup(answer: (id: string) => Promise<unknown>, show?: AttachmentDeps['show']) {
  const asked: string[] = [];
  const fetch = vi.fn(async (attachment: SupportChatAttachment) => {
    asked.push(attachment.id);
    return answer(attachment.id) as Promise<AttachmentOut>;
  });
  const messages = shallowRef<SupportChatMessage[]>([]);
  const scope = effectScope();
  const opened: string[] = [];
  const openFile = vi.fn(async (attachment: SupportChatAttachment, fetchIt: () => Promise<AttachmentOut>) => {
    await fetchIt();
    opened.push(attachment.id);
  });
  const failed = vi.fn();
  const files = scope.run(() => useAttachments({ fetch, messages: () => messages.value }, { openFile, failed, show }))!;
  return { files, messages, asked, scope, opened, failed };
}

const file = (id: string) => Promise.resolve({ filename: `${id}.bin`, content_type: 'image/jpeg', content_base64: 'AAEC' });

let made = 0;
beforeEach(() => {
  made = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:hub/${++made}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('useAttachments', () => {
  it('brings the photos and videos of the messages on screen once, and shows each when it came', async () => {
    let answerPhoto: (value: unknown) => void = () => undefined;
    const s = setup((id) => (id === 'a1' ? new Promise((resolve) => (answerPhoto = resolve)) : file(id)));
    s.messages.value = [message('m1', [PHOTO, PDF]), message('m2', [VIDEO])];
    await flush();
    expect(s.asked).toEqual(['a1', 'a2']);
    expect(s.files.shown.value.map((m) => m.attachments.map(({ id }) => id))).toEqual([['a3'], ['a2']]);
    expect(s.files.attachmentUrl(VIDEO)).toBe('blob:hub/1');
    answerPhoto({ filename: 'color.jpg', content_type: 'image/jpeg', content_base64: 'AAEC' });
    await flush();
    expect(s.files.shown.value[0].attachments.map(({ id }) => id)).toEqual(['a1', 'a3']);
    expect(s.files.attachmentUrl(PHOTO)).toBe('blob:hub/2');
    s.messages.value = [...s.messages.value, message('m3', [])];
    await flush();
    expect(s.asked).toEqual(['a1', 'a2']);
    s.scope.stop();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:hub/1');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:hub/2');
  });

  it('shows a photo that could not come as a file, which opening tries again', async () => {
    const s = setup((id) => (id === 'a1' ? Promise.reject(GONE) : file(id)));
    s.messages.value = [message('m1', [PHOTO])];
    await flush();
    expect(s.files.shown.value[0].attachments).toEqual([PHOTO]);
    expect(s.files.attachmentUrl(PHOTO)).toBe('');
    const event = new MouseEvent('click', { cancelable: true });
    s.files.open(PHOTO, event);
    await flush();
    expect(event.defaultPrevented).toBe(true);
    expect(s.asked).toEqual(['a1', 'a1']);
    expect(s.failed).toHaveBeenCalledWith(GONE.message);
  });

  it('brings any other file when it is opened, and lets the browser open what already came', async () => {
    const s = setup((id) => file(id));
    s.messages.value = [message('m1', [PDF, VIDEO])];
    await flush();
    expect(s.asked).toEqual(['a2']);
    const opening = new MouseEvent('click', { cancelable: true });
    s.files.open(PDF, opening);
    await flush();
    expect(opening.defaultPrevented).toBe(true);
    expect(s.asked).toEqual(['a2', 'a3']);
    expect(s.opened).toEqual(['a3']);
    expect(s.failed).not.toHaveBeenCalled();
    const shown = new MouseEvent('click', { cancelable: true });
    s.files.open(VIDEO, shown);
    expect(shown.defaultPrevented).toBe(false);
    s.scope.stop();
  });

  it('hands what already came to the page that shows it, and its link leads nowhere', async () => {
    const show = vi.fn();
    const s = setup((id) => file(id), show);
    s.messages.value = [message('m1', [PHOTO])];
    await flush();
    const pressed = new MouseEvent('click', { cancelable: true });
    s.files.open(PHOTO, pressed);
    expect(pressed.defaultPrevented).toBe(true);
    expect(show).toHaveBeenCalledWith(PHOTO, 'blob:hub/1');
    expect([s.asked, s.opened]).toEqual([['a1'], []]);
  });

  it('a photo that could not come is asked again, not shown', async () => {
    const show = vi.fn();
    const s = setup((id) => (id === 'a1' ? Promise.reject(GONE) : file(id)), show);
    s.messages.value = [message('m1', [PHOTO])];
    await flush();
    s.files.open(PHOTO, new MouseEvent('click', { cancelable: true }));
    await flush();
    expect(show).not.toHaveBeenCalled();
    expect(s.asked).toEqual(['a1', 'a1']);
  });
});
