// The preview frames the draft the server holds, so it reloads whenever that draft says something new: after a save
// of the editor and when one made elsewhere (the assistant, another device) comes in live. A result that says the
// same (its own save coming back, a publication) leaves it as it is. It also reloads each time the page comes back on
// view: what it shows from the other apps (the catalog, the menus, the business's name) may have changed meanwhile,
// and Ionic shows the same page, left mounted, with what it had painted.
import { onPageReturn } from '@erplora/ui/sdk';
import { readonly, ref, type Ref, watch } from 'vue';

import { sameDraft } from '../lib/draft';
import type { SaveIn } from '../operations';

/** The preview's reload key, following `saved` (what the server holds of the draft) and the page's returns. */
export function usePreviewReload(saved: Ref<SaveIn | null>): Readonly<Ref<number>> {
  const key = ref(1);
  watch(saved, (now, before) => {
    if (now && before && !sameDraft(now, before)) key.value += 1;
  });
  onPageReturn(() => (key.value += 1));
  return readonly(key);
}
