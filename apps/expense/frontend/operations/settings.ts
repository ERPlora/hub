// The types of the expense settings (`apps/expense/schemas.py`, «Settings and the sending to the accountant»).
import type { MailRecipient } from '../../../../base/frontend/operations/people';

export type SendEvery = 'month' | 'quarter';
export type EmailStatus = 'queued' | 'sending' | 'sent' | 'failed';
export type EmailFailure =
  | 'refused'
  | 'unavailable'
  | 'no_reply'
  | 'not_built'
  | 'unconfirmed'
  | 'not_a_member'
  | 'password_rejected'
  | 'signed_out'
  | '';

export interface NextSend {
  on: string;
  period_from: string;
  period_to: string;
}

export interface PeriodEmail {
  to_address: string;
  status: EmailStatus;
  failure: EmailFailure;
}

export interface LastSend {
  period_from: string;
  period_to: string;
  emails: PeriodEmail[];
}

export interface DueCount {
  count: number;
  overdue: number;
  earliest: string | null;
}

export interface ExpenseSettingsFields {
  send_enabled: boolean;
  send_to: string[];
  /** The business’s own address the listing leaves from; empty: ERPlora’s. */
  send_from: string;
  send_every: SendEvery;
  remind_enabled: boolean;
  remind_days: number;
}

export interface ExpenseSettings extends ExpenseSettingsFields {
  updated_at: string | null;
  next_send: NextSend | null;
  last_send: LastSend | null;
  due: DueCount | null;
  /** Whom the reader may choose for `send_to`: themselves first, then the business’s people they may see. */
  recipients: MailRecipient[];
  /** The business’s own addresses the reader may choose for `send_from`. */
  senders: string[];
}

export type ExpenseSettingsPatch = Partial<ExpenseSettingsFields>;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'expense.settings.get': { input: Record<string, never>; output: ExpenseSettings };
    'expense.settings.update': { input: ExpenseSettingsPatch; output: ExpenseSettings };
  }
}
