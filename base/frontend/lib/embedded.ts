// What Django embeds in the page (`base/spa.py`): its JSON blocks, and the shape of `hub-home`.
import type { DeclaredTableTool } from './table-tools';
/** A `<script type="application/json">` block Django embedded (`base/spa.py`); none when missing or broken. */
export function readJsonBlock<T>(id: string, doc: Document = document): T | undefined {
  const text = doc.getElementById(id)?.textContent;
  if (!text) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

/** What `base/spa.py` embeds as `hub-home`. */
export interface HubHome {
  name: string;
  plan_url: string;
  /** The person's account on erplora.com (the user menu's «My account»). */
  account_url: string;
  /** Where to write to ERPlora's support when its chat does not answer. */
  support_email?: string;
  /** «Members» of this business on erplora.com, where people are invited, given a role and removed. */
  members_url?: string;
  /** This business on erplora.com's panel (the bar's «erplora.com», BASE-F11); empty for who may not open it. */
  manage_url?: string;
  /** ERPlora's own business, which has no plan to offer nor to ask for. */
  platform?: boolean;
  /** Whether this business also has the assistant that works from the browser (`lib/assistant-browser.ts`). */
  assistant_browser?: boolean;
  /** Whether that one learns the operations from the catalogue of the server (`lib/assistant-catalog.ts`). */
  assistant_catalog?: boolean;
  assistant_server?: boolean;
  /** With that assistant, the fields of each write that are the key of its attempt (`base/attempt_fields.py`). */
  attempt_keys?: Record<string, string[]>;
  /** With that assistant, the operations never done from the chat (`lib/assistant-not-from-chat.ts`). */
  not_from_chat?: string[];
  /** erplora.com's door to the ERPlora app of each system it publishes (hub#683; `lib/app-downloads.ts`). */
  app_downloads?: Record<string, string>;
  /** The pieces the apps put on the toolbar of every list (`base/table_tools.py`; `lib/table-tools.ts`). */
  table_tools?: DeclaredTableTool[];
}
