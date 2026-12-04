// The chat page's way in through base's public door (`base/frontend/lib/public-door.ts`): its operations posted to
// `/p/<slug>/api/<operation>`, the conversation's key in the body.
import type { ApiClient, SpaConfig } from '@erplora/ui/sdk';

import { type DoorDeps, openPublicDoor } from '../../../../base/frontend/lib/public-door';

/** The operations of the page (they ask `chat.public`, the one permission the door holds). */
export const PUBLIC_OPERATIONS = [
  'chat.public.page',
  'chat.public.messages',
  'chat.public.send',
  'chat.public.attachment',
] as const;

export function openDoor(config: SpaConfig, slug: string, deps?: DoorDeps): ApiClient {
  return openPublicDoor(config, { slug, operations: PUBLIC_OPERATIONS }, deps).api;
}
