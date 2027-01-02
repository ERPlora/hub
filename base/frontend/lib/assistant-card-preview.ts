// The card of a write, and what a dangerous one will do before the person's yes: the Hub reads it for the person, with
// the data the write would be sent with, by the read its app declares. One that cannot be read draws no card: nothing
// is confirmed blind.
import type { AssistantCard } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import { type CardOf, writeCard } from './assistant-card';
import { cardWords, type WordsOf } from './assistant-card-words';
import type { Translate } from './translate';

/** A write to draw the card of: what it sends, the sentence the person reads and the words of its operation when they
 *  were already asked for. */
export type Drawn = CardOf & WordsOf & { summary: string };

/** The card of `write`, in the words of its operation and, when it is dangerous, with what it will do, its amounts in the
 *  business's currency unless its read answers another; `refused`, why none can be drawn. */
export async function drawnCard(client: LiveClient, write: Drawn, t: Translate): Promise<AssistantCard | { refused: unknown }> {
  const words = await cardWords(client, write, t);
  const card = await writeCard(write, write.summary, words);
  if (card.risk !== 'high') return card;
  try {
    const { preview } = await client.api.call('base.operation.preview', { operation: write.operation, input: JSON.stringify(write.input) });
    return { ...card, preview, money: words.money ?? null };
  } catch (refused) {
    return { refused };
  }
}
