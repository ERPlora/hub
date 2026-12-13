// The chat page's way in through base's public door (`base/frontend/lib/public-door.ts`): its operations posted to
// `/p/<slug>/api/<operation>`, with the device's cookie the Hub left and an email link's key in the body, and
// reCAPTCHA's site key for the page's form.
import type { ApiClient, SpaConfig } from '@erplora/ui/sdk';

import { type DoorDeps, openPublicDoor } from '../../../../base/frontend/lib/public-door';

export interface ChatDoor {
  api: ApiClient;
  /** Empty while reCAPTCHA is off. */
  recaptchaSiteKey: string;
}

/** The operations of the page (they ask `chat.public`, the one permission the door holds). */
export const PUBLIC_OPERATIONS = [
  'chat.public.page',
  'chat.public.conversations',
  'chat.public.messages',
  'chat.public.send',
  'chat.public.open',
  'chat.public.attachment',
  'chat.public.read',
] as const;

export function openDoor(config: SpaConfig, slug: string, deps?: DoorDeps): ChatDoor {
  const { api, recaptchaSiteKey } = openPublicDoor(config, { slug, operations: PUBLIC_OPERATIONS }, deps);
  return { api, recaptchaSiteKey };
}
