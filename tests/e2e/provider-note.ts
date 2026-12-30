// The marker `E2E-NOTE` of the assistant's e2e provider (assistant-provider.ts): as the real model sometimes does, it
// writes a working note in English beside its read, whatever the person's language, then answers in the turn's
// language with what the read gave (BASE-F93: only the answer is left in the bubble and in the saved conversation).
import { call, type ProviderAnswer, text } from './provider-answer';

export const ENGLISH_NOTE = 'I need the items first, so I will list them.';

/** The answer after the read: how many items it listed, in each language. */
export const NOTE_ANSWER = {
  en: (listed: number) => `You have ${listed} items.`,
  es: (listed: number) => `Tienes ${listed} artículos.`,
} as const;

interface Asked {
  question: string;
  language: keyof typeof NOTE_ANSWER;
  results: readonly { content?: unknown }[];
}

const rowsOf = (content: unknown): number => {
  const answer = JSON.parse(typeof content === 'string' ? content : '{}') as { rows?: unknown[] };
  return answer.rows?.length ?? 0;
};

export function noteAnswer({ question, language, results }: Asked): ProviderAnswer | undefined {
  if (!question.includes('E2E-NOTE')) return undefined;
  if (results.length === 0) return call('demo__item__list', {}, ENGLISH_NOTE);
  return text(NOTE_ANSWER[language](rowsOf(results[0].content)));
}
