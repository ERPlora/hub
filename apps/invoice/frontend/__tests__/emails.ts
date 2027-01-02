// An email of an invoice or a quote as its list gives it: one that left with its copy kept, and one that did not leave.
import type { InvoiceEmailOut } from '../../../../frontend/generated/operation-types/invoice';

export const SENT: InvoiceEmailOut = {
  id: 'e1',
  to: 'ana@example.com',
  status: 'sent',
  requested_at: '2026-11-24T11:00:00Z',
  sent_at: '2026-11-24T11:00:05Z',
  reason: '',
  copied: true,
  copy_error: '',
};

export const FAILED: InvoiceEmailOut = {
  ...SENT,
  id: 'e2',
  status: 'failed',
  sent_at: null,
  reason: 'That address does not accept the email.',
  copied: false,
};
