// Ionic's router outlet keeps a page mounted under the screen opened over it (from «My apps», a link) and shows that same
// page, with what it held, when its address is opened again. A page left with changes not saved asked «Discard
// changes?» on the way out, so once it is out of sight what it held goes, and it opens again as saved.
import { unsavedOn } from '@erplora/ui/shell';
import { onIonViewDidLeave } from '@ionic/vue';
import { getCurrentInstance } from 'vue';
import { useRouter } from 'vue-router';

/** Called from a page's setup: `release` runs once the page is out of sight after being left with changes not saved.
 *  `stays` names the addresses that open over the page without asking (another record of the same screen, which only
 *  changes the address's id): what the page held stays for coming back to it. */
export function onLeftUnsaved(release: () => void, stays: (path: string) => boolean = () => false): void {
  const instance = getCurrentInstance();
  const router = useRouter();
  onIonViewDidLeave(() => {
    const page = instance?.vnode.el;
    if (!(page instanceof Element) || !unsavedOn(page) || stays(router.currentRoute.value.path)) return;
    release();
  });
}
