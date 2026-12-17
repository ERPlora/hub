// The ring of an open Hub of the team when a customer writes: the newest unread message of the chat, followed live,
// rings the common chime each time a later one arrives. The first answer, and the first after coming back online, only
// learn where things stand: a sound missed meanwhile is not played late. The chime itself waits for the page's first
// touch or key, as a browser lets a page sound only after one.
import type { ChimeOptions } from '@erplora/ui/shell';
import { Chime } from '@erplora/ui/shell';
import { useLive } from '@erplora/ui/sdk';
import { watch } from 'vue';

const RING: ChimeOptions = { tone: 'chime', volume: 70 };

export function useChatRing(chime: Pick<Chime, 'play'> = new Chime()): void {
  const { data, status } = useLive('chat.conversation.notices', { limit: 1 });
  /** The newest customer's message heard, as a time; undefined while none. */
  let heard: number | undefined;
  let learnt = false;

  watch(status, (now) => {
    if (now === 'reconnecting') learnt = false;
  });
  watch(data, (now) => {
    const newest = now?.rows[0];
    if (!now) return;
    const at = newest ? Date.parse(newest.at) : undefined;
    const later = at !== undefined && (heard === undefined || at > heard);
    if (later && learnt) chime.play(RING);
    if (later) heard = at;
    learnt = true;
  });
}
