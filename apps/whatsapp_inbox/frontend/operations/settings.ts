// Types of apps/whatsapp_inbox/schemas/settings.py for the SDK.

export type SettingsGetIn = Record<string, never>;

export interface SettingsUpdateIn {
  sign_messages?: boolean | null;
  auto_reply?: boolean | null;
}

export interface SettingsOut {
  sign_messages: boolean;
  /** The agent answers what the customers write. */
  auto_reply: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'whatsapp_inbox.settings.get': { input: SettingsGetIn; output: SettingsOut };
    'whatsapp_inbox.settings.update': { input: SettingsUpdateIn; output: SettingsOut };
  }
}
