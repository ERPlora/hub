// `useQrPrint(ready)`: prints the QR cards that a hidden `QrSheet` holds (its first element, under `holder`), once
// every QR is drawn (`ready`, from `useQrImages`) and each image decoded, so the paper never prints a blank square. A
// print that fails rejects: the page says why, with its own words.
import { nextTick, type Ref, ref, watch } from 'vue';

import { printPaper } from '../../../../base/frontend/lib/print';

/** A card of the sheet: the address its QR opens, what it opens, a detail below (a table's zone) and its QR's name. */
export interface QrCard {
  key: string;
  url: string;
  title: string;
  detail?: string | null;
  alt: string;
}

function drawn(ready: Ref<boolean>): Promise<void> {
  if (ready.value) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = watch(ready, (now) => {
      if (!now) return;
      stop();
      resolve();
    });
  });
}

export function useQrPrint(ready: Ref<boolean>) {
  const holder = ref<HTMLElement | null>(null);
  const cards = ref<QrCard[]>([]);
  const printing = ref(false);

  async function print(next: QrCard[], title: string): Promise<void> {
    printing.value = true;
    try {
      cards.value = next;
      await drawn(ready);
      await nextTick();
      const paper = holder.value?.firstElementChild as HTMLElement;
      await Promise.all([...paper.querySelectorAll('img')].map((img) => img.decode?.().catch(() => undefined)));
      await printPaper(paper, { title });
    } finally {
      printing.value = false;
    }
  }

  return { holder, cards, printing, print };
}
