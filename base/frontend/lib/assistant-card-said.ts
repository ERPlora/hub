// The data of a card as the app of its write says them, worked out by the Hub (`base.operation.check`): the sentence to
// read out to a customer, the apps that go off with another, the change of a charge in cash.
import { type AssistantField, fieldText } from '@erplora/ui/components';

import type { CardWords } from './assistant-card-words';

/** What the Hub says of a datum only in part: a list by how many items it has, or nothing of a file it was not sent. */
const saidInPart = ({ kind, named }: AssistantField) => kind === 'empty' || (kind === 'list' && !named);

/** `said` in words, each datum by its label; one the Hub says only in part, as the page says it of what is sent
 *  (`own`). */
export async function saidData(said: AssistantField[], { money, t }: CardWords, own: () => Promise<AssistantField[]>): Promise<AssistantField[]> {
  const ours = said.some(saidInPart) ? await own() : [];
  const format = { locale: document.documentElement.lang || 'en', money, t };
  return said.map((field) => {
    const mine = saidInPart(field) ? ours.find(({ name }) => name === field.name) : undefined;
    return mine ?? { name: field.name, label: field.label, kind: 'text', titled: true, value: fieldText(field, format) };
  });
}
