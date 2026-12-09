// The name of the screen a list is on, as its menu entry says it in the person's language («Categorías») or, for the
// platform's own screens the menu does not hold, as their name («Empleados»), for a list whose table has no title of its
// own: what its download is called and what a report opened from it calls its data.
import type { SessionMenuSection } from '@erplora/ui/shell';

import { platformScreenKey } from './assistant-hub';

/** The label of the menu entry that is `path` or covers it, the longest; else the platform's name of `path`; empty when
 *  neither names it. */
export function screenTitle(menu: readonly SessionMenuSection[], path: string, t: (key: string) => string): string {
  const covering = menu
    .flatMap((section) => section.items)
    .filter((item) => path === item.path || path.startsWith(`${item.path}/`))
    .sort((one, other) => other.path.length - one.path.length);
  if (covering[0]) return covering[0].label;
  const platform = platformScreenKey(path);
  return platform ? t(platform) : '';
}
