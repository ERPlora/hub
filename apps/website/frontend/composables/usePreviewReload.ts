// The preview frames the draft the server holds, so it reloads whenever that draft says something new: after a save
// of the editor and when one made elsewhere (the assistant, another device) comes in live. A result that says the
// same (its own save coming back, a publication) leaves it as it is. The logo its bar shows is the business's, which
// changes in Settings › Business without any save of the draft, so a new one reloads it too.
import { readonly, ref, type Ref, watch } from 'vue';

import { sameDraft } from '../lib/draft';
import type { SaveIn } from '../operations';

/** The preview's reload key, following `saved` (what the server holds of the draft) and `logo` (the bar's; `null`
 *  until the site is read). */
export function usePreviewReload(saved: Ref<SaveIn | null>, logo: Readonly<Ref<string | null>>): Readonly<Ref<number>> {
  const key = ref(1);
  watch(saved, (now, before) => {
    if (now && before && !sameDraft(now, before)) key.value += 1;
  });
  watch(logo, (now, before) => {
    if (now !== null && before !== null) key.value += 1;
  });
  return readonly(key);
}
