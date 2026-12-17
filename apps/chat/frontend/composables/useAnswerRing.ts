// The customer's ring on the chat page: the common chime, once for each read that brings a later answer of the business.
// The first thread shown only learns where things stand, so neither what the conversation opened with nor the earlier
// messages brought later ring. Inside the website's chat window the page lives on while the window is closed: there it
// learns without ringing, so what came meanwhile does not ring when it opens again.
import type { SupportChatMessage, SupportChatThread } from '@erplora/ui/components';
import { Chime, type ChimeOptions } from '@erplora/ui/shell';
import { type Ref, watch } from 'vue';

const RING: ChimeOptions = { tone: 'chime', volume: 70 };

/** When the business last answered in `messages`, as a time; undefined while it has not. */
function newestAnswer(messages: readonly SupportChatMessage[]): number | undefined {
  const answers = messages.filter(({ author }) => author === 'agent').map(({ created_at }) => Date.parse(created_at));
  return answers.length ? Math.max(...answers) : undefined;
}

/** False while the page is the frame of a closed window: the website's chat window keeps its frame when closed. */
function inView(): boolean {
  const frame = window.frameElement;
  if (!frame) return true;
  // Safari before 17.4 has no checkVisibility; a closed window hides its frame, which then has no box.
  return typeof frame.checkVisibility === 'function' ? frame.checkVisibility() : frame.getClientRects().length > 0;
}

export function useAnswerRing(
  thread: Readonly<Ref<SupportChatThread<SupportChatMessage>>>,
  chime: Pick<Chime, 'play'> = new Chime(),
): void {
  let heard: number | undefined;
  let learnt = false;

  watch(thread, ({ messages }) => {
    const at = newestAnswer(messages);
    const later = at !== undefined && (heard === undefined || at > heard);
    if (later && learnt && inView()) chime.play(RING);
    if (later) heard = at;
    learnt = true;
  });
}
