// `@erplora/ui/shell` as every test of the hub has it (its toasts, spies), with `useNarrowPage` answering
// `narrowPage.value`: happy-dom lays nothing out, so a test says whether the page is narrow before mounting it. The bar of a
// narrow page folds its actions, so `useBarFolded` answers the same and `useTopbarMenu` gives a piece its «⋮».
//   vi.mock('@erplora/ui/shell', (actual) => import('<…>/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));
import { ref } from 'vue';

import { shellWithToastSpies } from './toast-spies';

export const narrowPage = { value: false };

export async function shellWithNarrowPage(importOriginal: () => Promise<unknown>): Promise<Record<string, unknown>> {
  return {
    ...(await shellWithToastSpies(importOriginal)),
    useNarrowPage: () => ref(narrowPage.value),
    useBarFolded: () => ref(narrowPage.value),
    useTopbarMenu: () => (narrowPage.value ? { closeThen: (action: () => void) => action() } : undefined),
  };
}
