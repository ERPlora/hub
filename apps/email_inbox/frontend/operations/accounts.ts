// Types of apps/email_inbox/schemas/accounts.py (and the refresh of schemas/sync.py) for the SDK.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export type Security = 'ssl' | 'starttls';
export type AccountStatus = 'connected' | 'importing' | 'password_rejected' | 'unreachable';
/** imap: its own servers and its password; graph: a Microsoft mailbox, reached by signing in with Microsoft. */
export type Transport = 'imap' | 'graph';

export interface AccountListIn {
  /** Settings' list: every account, with who sees it and its servers (only for who configures). */
  settings?: boolean;
}

export interface AccountPersonOut {
  id: string;
  name: string;
}

/** The servers of an account, incoming then outgoing. */
export interface AccountServers {
  imap_host: string;
  imap_port: number;
  imap_security: Security;
  imap_username: string;
  smtp_host: string;
  smtp_port: number;
  smtp_security: Security;
  smtp_username: string;
}

export interface AccountOut {
  id: string;
  address: string;
  status: AccountStatus;
  status_message: string;
  transport: Transport;
  is_chat: boolean;
  /** Its conversations with unread emails, in «Important». */
  unread: number;
  connected_at: string;
  synced_at: string | null;
  unreachable_since: string | null;
  people?: AccountPersonOut[] | null;
  connected_by?: AccountPersonOut | null;
  /** Settings: the Microsoft account it was signed in with. */
  signed_in_as?: string | null;
  imap_host?: string | null;
  imap_port?: number | null;
  imap_security?: Security | null;
  imap_username?: string | null;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_security?: Security | null;
  smtp_username?: string | null;
}

export interface AccountListOut {
  rows: AccountOut[];
}

export interface AgentListIn extends PageIn {
  /** None: the whole team, to choose who sees an account (only for who configures). */
  account_id?: string;
  search?: string;
}

export interface AgentOut {
  id: string;
  name: string;
  role: string;
}

export interface DiscoverIn {
  address: string;
}

/** Email at Microsoft: work (Microsoft 365) or personal (Outlook.com, Hotmail, Live). */
export interface MicrosoftOut {
  kind: 'work' | 'personal';
  /** Work accounts: Microsoft's page where an administrator approves ERPlora for the organization. */
  admin_consent_url: string | null;
}

export interface DiscoverOut extends Partial<AccountServers> {
  found: boolean;
  is_gmail: boolean;
  microsoft?: MicrosoftOut | null;
}

export interface ConnectIn extends Partial<AccountServers> {
  address: string;
  password: string;
}

export interface ConnectOut {
  id: string;
  address: string;
  status: AccountStatus;
}

/** The address to connect, or the Microsoft account to sign in again. */
export interface MicrosoftSignInIn {
  address?: string;
  account_id?: string;
}

/** Microsoft's answer, as its page sent it back to Settings. */
export interface MicrosoftConnectIn {
  state: string;
  code?: string;
  error?: string;
  error_description?: string;
}

export interface MicrosoftConnectOut extends ConnectOut {
  /** An account already connected, signed in again. */
  reconnected: boolean;
}

export interface UpdateIn extends AccountServers {
  account_id: string;
  password: string;
}

export interface AccountRefIn {
  account_id: string;
}

export interface AccessIn {
  account_id: string;
  people: string[];
}

export interface AccessOut {
  id: string;
  people: AccountPersonOut[];
}

export interface RefreshOut {
  accounts: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'email_inbox.account.list': { input: AccountListIn; output: AccountListOut };
    'email_inbox.account.discover': { input: DiscoverIn; output: DiscoverOut };
    'email_inbox.account.connect': { input: ConnectIn; output: ConnectOut };
    'email_inbox.account.update': { input: UpdateIn; output: ConnectOut };
    'email_inbox.account.microsoft_sign_in': { input: MicrosoftSignInIn; output: { url: string } };
    'email_inbox.account.microsoft_connect': { input: MicrosoftConnectIn; output: MicrosoftConnectOut };
    'email_inbox.account.set_access': { input: AccessIn; output: AccessOut };
    'email_inbox.account.disconnect': { input: AccountRefIn; output: { id: string } };
    'email_inbox.account.refresh': { input: Record<string, never>; output: RefreshOut };
    'email_inbox.agent.list': { input: AgentListIn; output: Page<AgentOut> };
  }
}
