// The chat page's way in through base's public door (`base/frontend/lib/public-door.ts`): its operations posted to
// `/p/<slug>/api/<operation>` under the slug of the business the page's HTML names (its address, `/chat`, names none),
// the conversation's key in the body, reCAPTCHA's site key for the page's form, and the look of the business's published
// website, which the page wears.
import type { ApiClient, SpaConfig } from '@erplora/ui/sdk';

import { type DoorDeps, doorSlug, openPublicDoor } from '../../../../base/frontend/lib/public-door';
import type { PublicLook } from '../../../../base/frontend/lib/public-look';

export interface ChatDoor {
  api: ApiClient;
  /** Empty while reCAPTCHA is off. */
  recaptchaSiteKey: string;
  /** The business whose chat it is. */
  slug: string;
  /** `null` without a published website. */
  look: PublicLook | null;
}

/** The operations of the page (they ask `chat.public`, the one permission the door holds). */
export const PUBLIC_OPERATIONS = [
  'chat.public.page',
  'chat.public.messages',
  'chat.public.send',
  'chat.public.attachment',
  'chat.public.confirm',
  'chat.public.set_emails',
] as const;

export function openDoor(config: SpaConfig, deps?: DoorDeps): ChatDoor {
  const slug = doorSlug(deps?.doc);
  const { api, recaptchaSiteKey, look } = openPublicDoor(config, { slug, operations: PUBLIC_OPERATIONS }, deps);
  return { api, recaptchaSiteKey, slug, look };
}
