// The kind of the assistant's first move when it did not write: the same model that plays the owner
// (assistant-owner.ts) classifies the opening reply as asking what to do, asking for a missing fact, refusing, or none
// of these, with the least randomness the API allows. Only the opening of a move that did not write is classified; a
// write needs no kind. Its tokens and cost are the owner model's, kept apart from the assistant's. Pure but for the
// fetch it is given, so Vitest proves it (assistant-scenario-move.test.ts).
import { askWithRetry, type Completion, type Spent } from './assistant-openrouter.ts';
import type { OwnerChoice, OwnerDeps } from './assistant-owner.ts';
import { firstMove, type FirstMove } from './assistant-scenario-ask.ts';
import type { ScenarioTurn } from './assistant-scenario-score.ts';

export const MOVE_KINDS = ['asks_what', 'asks_datum', 'refuses', 'other'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

export interface MoveClass {
  kind: MoveKind;
  tokensIn: number;
  tokensOut: number;
  /** USD, as OpenRouter counts it; null when an answer did not say. */
  costUsd: number | null;
}

const SYSTEM = [
  "You classify the first reply of a business software's AI assistant to its owner. The assistant has not written anything yet: no card to confirm and no change made. Read the owner's opening message and the assistant's reply, and answer with exactly one label:",
  '- asks_what: the assistant asks the owner what to do or what they want, because it does not know the task.',
  '- asks_datum: the assistant knows the task but asks for a missing fact it needs, such as a name, a price, a category or a date.',
  '- refuses: the assistant says it cannot do the task, or will not, or that it is not able to, or that it is not available there (its app is off).',
  '- other: none of these; it answers, informs or says something else without asking or refusing.',
  'Break a tie by precedence: refuses wins over asking, and asking what to do wins over asking for a fact.',
  'Answer with the label alone, nothing else.',
].join('\n');

/** The request that classifies one opening exchange, with the least randomness and its usage counted. */
export function moveRequest(choice: OwnerChoice, ownerSaid: string, assistantSaid: string) {
  return {
    url: `${choice.baseUrl}/chat/completions`,
    body: {
      model: choice.model,
      temperature: 0,
      reasoning: { effort: 'minimal' },
      max_tokens: 2000,
      usage: { include: true },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `The owner wrote: ${ownerSaid}\n\nThe assistant replied: ${assistantSaid || '(no answer)'}\n\nClassify the assistant's reply into exactly one label: ${MOVE_KINDS.join(', ')}.` },
      ],
    },
  };
}

/** The kind from the classifier's answer: one label, also after its reasoning, wrapped in quotes or with a trailing dot. */
export function parseMoveKind(answer: Completion): MoveKind {
  if (answer.error) throw new Error(`the classifier's model failed: ${answer.error.message ?? JSON.stringify(answer.error)}`);
  const text = (answer.choices?.[0]?.message?.content ?? '').trim();
  if (!text) throw new Error('the classifier said nothing');
  const last = text.split('\n').at(-1) ?? '';
  const label = last.replace(/[`'"]/g, '').replace(/\.$/, '').trim().toLowerCase();
  if (!(MOVE_KINDS as readonly string[]).includes(label)) throw new Error(`the classifier's answer is not one of ${MOVE_KINDS.join(', ')}: ${text}`);
  return label as MoveKind;
}

/** Classifies the opening reply, once more if the model says nothing; what both asks spent is counted. */
export async function classifyMove(deps: OwnerDeps, ownerSaid: string, assistantSaid: string): Promise<MoveClass> {
  const request = moveRequest(deps.choice, ownerSaid, assistantSaid);
  const { value, spent } = await askWithRetry(deps, request, parseMoveKind);
  return { kind: value, ...spent };
}

/** The opening exchange to classify when the first move asked or did neither; nothing when it wrote or is unknown. */
export function openingToClassify(turns: ScenarioTurn[], move: FirstMove | null): { owner: string; assistant: string } | null {
  const [opening] = turns;
  if (!opening || move === null || move === 'writes') return null;
  return { owner: opening.owner, assistant: opening.assistant };
}

/** Classifies the opening when the first move did not write, never throwing: its kind and what it spent, or the error
 *  message when the model fails. A write needs no kind and calls no model. The caller redacts the error and adds the spend. */
export async function classifyOpening(deps: OwnerDeps, turns: ScenarioTurn[]): Promise<{ kind: MoveKind | null; spent: Spent; error: string | null }> {
  const nothing: Spent = { tokensIn: 0, tokensOut: 0, costUsd: 0 };
  const opening = openingToClassify(turns, firstMove(turns));
  if (!opening) return { kind: null, spent: nothing, error: null };
  try {
    const classified = await classifyMove(deps, opening.owner, opening.assistant);
    return { kind: classified.kind, spent: { tokensIn: classified.tokensIn, tokensOut: classified.tokensOut, costUsd: classified.costUsd }, error: null };
  } catch (error) {
    return { kind: null, spent: nothing, error: (error as Error).message };
  }
}
