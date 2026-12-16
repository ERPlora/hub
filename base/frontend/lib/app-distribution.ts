// Which copy of the Hub this is: `web` in a browser, known from the first frame; in the installed app, where its binary
// came from (`device_context`'s `distribution`: `play`, `msstore` or `direct`), unknown until the app answers. An older
// app that does not say it was installed by hand.
import { nativeBridge } from '@erplora/ui/shell';
import { readonly, ref, type Ref } from 'vue';

const IN_A_BROWSER: Readonly<Ref<string | undefined>> = readonly(ref('web'));

/** The installed app's answer, shared by every screen of this page; `undefined` until asked. */
let asked: { copy: Ref<string | undefined> } | undefined;

export function appDistribution(win: object = window): Readonly<Ref<string | undefined>> {
  const bridge = nativeBridge(win);
  if (!bridge) return IN_A_BROWSER;
  if (!asked) {
    const question = { copy: ref<string | undefined>() };
    asked = question;
    bridge.invoke('device_context').then(
      (context) => {
        const said = (context as { distribution?: unknown } | null)?.distribution;
        question.copy.value = typeof said === 'string' ? said : 'direct';
      },
      (error: unknown) => {
        // Unknown while it cannot be told; the next screen asks again.
        console.error('hub: device_context failed', error);
        if (asked === question) asked = undefined;
      },
    );
  }
  return readonly(asked.copy);
}

/** Forgets the installed app's answer (tests). */
export function forgetAppDistribution(): void {
  asked = undefined;
}
