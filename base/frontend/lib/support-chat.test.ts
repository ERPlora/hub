import { expect, it } from 'vitest';

import { attachmentUrl } from './support-chat';

it('a file of the conversation is at the Hub’s own address', () => {
  expect(attachmentUrl({ id: 'f1' })).toBe('/api/support/attachments?id=f1');
});
