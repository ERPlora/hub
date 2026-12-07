// The menus' public page's way in through base's public door (`base/frontend/lib/public-door.ts`): its one read posted
// to `/p/<slug>/api/combo.public.menu`, and the business's money, which the page's HTML carries.
import type { SpaConfig } from '@erplora/ui/sdk';

import { type DoorDeps, openPublicDoor, type PublicDoorClient } from '../../../../base/frontend/lib/public-door';

/** The page's operations: they ask `combo.public`, the one permission the door holds. */
export const PUBLIC_OPERATIONS = ['combo.public.menu'] as const;

export function openDoor(config: SpaConfig, slug: string, deps?: DoorDeps): PublicDoorClient {
  return openPublicDoor(config, { slug, operations: PUBLIC_OPERATIONS }, deps);
}
