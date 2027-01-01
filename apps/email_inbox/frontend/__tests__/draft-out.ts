// The drafts the email inbox's tests share: Luis's reply to Lucía, as the Hub keeps it, changed where a test says.
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** Lucía, whom the drafts of the tests answer. */
export const LUCIA = { address: 'lucia@cliente.example', name: 'Lucía Ferrer' };

/** Luis's reply to Lucía, as the Hub keeps it. */
export const draftOut = (over: Partial<DraftOut> = {}): DraftOut => ({
  id: 'd1',
  send_key: 'k1',
  account_id: 'a1',
  account_address: 'citas@salon.example',
  conversation_id: 'c1',
  answers_id: 'm1',
  to: [LUCIA],
  cc: [],
  bcc: [],
  subject: '',
  text: 'Hola',
  attachments: [],
  forward: false,
  reply_all: false,
  forward_of: null,
  author_id: 'u1',
  author_name: 'Luis Gil',
  mine: true,
  orphan: false,
  status: 'draft',
  send_at: null,
  saved_at: '2026-12-03T11:41:00Z',
  version: 1,
  error: '',
  ...over,
});
