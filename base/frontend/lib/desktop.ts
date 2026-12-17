// Whether the window is a desk's (Ionic's `xl`), where the bar has room for a name; a tablet, lying down too, is
// narrower.
import type { Ref } from 'vue';

import { useMediaQuery } from './media-query';

export const DESKTOP_QUERY = '(min-width: 1200px)';

/** Whether the window is a desk's, following it while the component is mounted; false without `matchMedia`. */
export function useDesktop(): Ref<boolean> {
  return useMediaQuery(DESKTOP_QUERY);
}
