// Ionic's router outlet keeps a page mounted under the screen opened over it (from «My apps», a link) and shows that same
// page, with what it held, when its address is opened again. A page left with changes not saved asked «Discard
// changes?» on the way out, so once it is out of sight what it held goes, and it opens again as saved.
import { unsavedOn } from '@erplora/ui/shell';
import { onIonViewDidLeave, onIonViewWillEnter } from '@ionic/vue';
import { getCurrentInstance, onScopeDispose } from 'vue';
import { useRouter } from 'vue-router';

/** Called from a page's setup: `release` runs once the page is out of sight after being left with changes not saved.
 *  `stays` names the addresses that open over the page without asking (another record of the same screen, which only
 *  changes the address's id): what the page held stays for coming back to it. Left from that other record, Ionic tells
 *  the page under it nothing, but the screen's question asked for it too, so it lets go once a way out ends elsewhere. */
export function onLeftUnsaved(release: () => void, stays: (path: string) => boolean = () => false): void {
  const instance = getCurrentInstance();
  const router = useRouter();
  const holds = () => {
    const page = instance?.vnode.el;
    return page instanceof Element && unsavedOn(page);
  };
  /** Since the page was last on view: left under another record, or what it held let go (once each time it is left). */
  let left: 'under' | 'let go' | null = null;
  const letGo = () => {
    left = 'let go';
    if (holds()) release();
  };
  onIonViewDidLeave(() => {
    if (left === 'let go' || !holds()) return;
    if (stays(router.currentRoute.value.path)) left = 'under';
    else letGo();
  });
  onIonViewWillEnter(() => (left = null));
  onScopeDispose(
    router.afterEach((to, _from, failure) => {
      if (left === 'under' && !failure && !stays(to.path)) letGo();
    }),
  );
}
