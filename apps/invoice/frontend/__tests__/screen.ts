// The shape of the screen a test of a sheet sets (`screen.phone`: a narrow page; `screen.desktop`), in place of
// `useNarrowPage` of the shell and base's `lib/desktop`:
//   vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
//   vi.mock('../../../../base/frontend/lib/desktop', () => import('../__tests__/screen'));
import { ref } from 'vue';

import { narrowPage } from '../../../../base/frontend/__tests__/narrow-page';

export const screen = {
  get phone(): boolean {
    return narrowPage.value;
  },
  set phone(narrow: boolean) {
    narrowPage.value = narrow;
  },
  desktop: false,
};
export const useDesktop = () => ref(screen.desktop);
