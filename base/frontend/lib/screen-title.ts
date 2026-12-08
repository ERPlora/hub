// The name of the screen a list is on, as its menu entry says it in the person's language («Categorías»), for a list
// whose table has no title of its own: what its download is called and what a report opened from it calls its data.
import type { SessionMenuSection } from '@erplora/ui/shell';

/** The label of the menu entry that is `path` or covers it, the longest; empty when none does. */
export function screenTitle(menu: readonly SessionMenuSection[], path: string): string {
  const covering = menu
    .flatMap((section) => section.items)
    .filter((item) => path === item.path || path.startsWith(`${item.path}/`))
    .sort((one, other) => other.path.length - one.path.length);
  return covering[0]?.label ?? '';
}
