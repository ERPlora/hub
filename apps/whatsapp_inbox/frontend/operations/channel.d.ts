// Types of apps/whatsapp_inbox/schemas/channel.py for the SDK; what they follow, in ./fields.d.ts.

export type ChannelStatus = 'not_connected' | 'connected' | 'reconnect_needed';

export type ChannelGetIn = Record<string, never>;

export interface ChannelOut {
  status: ChannelStatus;
  phone_number: string;
  display_name: string;
  monthly_limit: number;
  monthly_usage: number;
  cap_reached: boolean;
  synced_at: string | null;
  manage_url: string;
  /** erplora.com's plans, where more WhatsApp messages come by upgrading; empty without erplora.com. */
  plans_url: string;
}

// ── Connecting the number from Settings (WHATSAPP_INBOX-F01, F02; erplora.com's doors 10–12) ────

export type ChannelPrepareIn = Record<string, never>;

export interface ChannelPrepareOut {
  available: boolean;
  reason: 'not_configured' | 'window_unavailable' | 'popups_blocked' | null;
  app_id: string;
  config_id: string;
  graph_version: string;
  redirect_uri: string;
}

export interface ChannelConnectIn {
  code: string;
  event: string;
  waba_id: string;
  phone_number_id: string;
  business_id: string;
}

export interface ChannelConnectOut {
  connected: boolean;
  phone_number: string;
  display_name: string;
  history_requested: boolean;
}

export type ChannelDisconnectIn = Record<string, never>;

export interface ChannelDisconnectOut {
  disconnected: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.channel.get': { input: ChannelGetIn; output: ChannelOut };
    'whatsapp_inbox.channel.prepare': { input: ChannelPrepareIn; output: ChannelPrepareOut };
    'whatsapp_inbox.channel.connect': { input: ChannelConnectIn; output: ChannelConnectOut };
    'whatsapp_inbox.channel.disconnect': { input: ChannelDisconnectIn; output: ChannelDisconnectOut };
  }
}
