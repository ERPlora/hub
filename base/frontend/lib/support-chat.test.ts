import { describe, expect, it } from 'vitest';

import type { SupportMessage } from '../operations/support';
import { attachmentUrl, withNewest } from './support-chat';

const thread = (...ids: string[]): SupportMessage[] =>
  ids.map((id) => ({ id, author: 'customer', author_name: 'Ana', text: id, created_at: '2026-12-02T10:00:00Z', attachments: [] }));
const ids = (messages: readonly SupportMessage[]) => messages.map(({ id }) => id);

describe('withNewest', () => {
  it('the newest messages replace those they bring again, and the earlier ones already read stay', () => {
    const held = { messages: thread('1', '2', '3', '4'), hasMore: false };

    const now = withNewest(held, { messages: thread('3', '4', '5'), has_more: true });

    expect([ids(now.messages), now.hasMore]).toEqual([['1', '2', '3', '4', '5'], false]);
  });

  it('when they do not meet what was read, only they stay: the gap is read back from them', () => {
    const now = withNewest({ messages: thread('1', '2'), hasMore: false }, { messages: thread('8', '9'), has_more: true });

    expect([ids(now.messages), now.hasMore]).toEqual([['8', '9'], true]);
  });
});

it('a file of the conversation is at the Hub’s own address', () => {
  expect(attachmentUrl({ id: 'f1' })).toBe('/api/support/attachments?id=f1');
});
