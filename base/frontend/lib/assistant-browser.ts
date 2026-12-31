// The assistant that works from the browser: its model asks for an operation and this page calls it, with the API and
// the session of the person, as any screen; what the person may not do, the API refuses. Every write asks first.
import {
  type AssistantBrowser,
  type AssistantPageTool,
  type HandedFile,
  type PageCall,
  pageReply,
  type RanOperation,
} from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import type { Router } from 'vue-router';

import type { AnswerMarks } from '../operations/catalog';
import { type AskApproval, questionOf, withApproval } from './approval';
import { answerMarks, answerTold } from './assistant-answer';
import { appsTold } from './assistant-apps';
import { attachedContent, attachedName, withAttachments } from './assistant-attachments';
import { attemptKeys, withoutKeys } from './assistant-attempt-keys';
import { writeCard } from './assistant-card';
import { businessWords, cardWords } from './assistant-card-words';
import { CONTRACTS_TOLD, contractsOf, operationsCatalog } from './assistant-catalog';
import { withoutDays } from './assistant-days';
import { operationNamed, type Operations, screenIndex } from './assistant-index';
import { instructions } from './assistant-instructions';
import { ROLE_DENIED, roleReach } from './assistant-reach';
import { readFile } from './assistant-read-file';
import { cutResult } from './assistant-result-cut';
import { Drafts } from './screen/drafts';
import { screenTools } from './screen/tools';
import type { Translate } from './translate';
import { businessZoneNow } from './zone';

/** The page the assistant works in: the session of the person and the router of the app, there once it has started. */
export interface AssistantPage {
  me: () => SessionMe | undefined;
  router: () => Router;
  t: Translate;
}

/** An operation the model asked for, with the name of its app as the person knows it. */
interface Asked {
  operation: string;
  input: Record<string, unknown>;
  kind: RanOperation['kind'];
  app: string;
  app_name: string;
  /** Which numbers of its answer are amounts or days. */
  marks?: Promise<AnswerMarks | undefined>;
}

/** The client, for an operation whose name the model gives. */
interface AnyOperation {
  call: (operation: string, input: unknown) => Promise<unknown>;
}

/** What the model hears of a write the person said no to. */
const NOT_CONFIRMED = {
  code: 'base.assistant_not_confirmed',
  message:
    "The person said no on this call's card, and the card is closed: this call did nothing. What the calls before it did is done and stays done. Say this was not done because they said no, and do not tell them to confirm it.",
};

/** What the model hears beside the error of a write the server refused: after one, it tended to plan the write anew and
 *  drop data it had taken from an attached file. */
const WRITE_REFUSED =
  'This write did nothing. To send it again, change only what the error names and keep the rest of its input as it was: what the person said or attached still holds.';

const OPERATION_INPUT = { operation: { type: 'string' }, input: { type: 'object' } };

const DESCRIBE = {
  name: 'hub_describe',
  description: CONTRACTS_TOLD.tool,
  parameters: {
    type: 'object',
    properties: { app: { type: 'string' }, operations: { type: 'array', items: { type: 'string' }, maxItems: 20 } },
    required: ['app'],
    additionalProperties: false,
  },
};

const READ = {
  name: 'hub_read',
  description:
    "Runs one read operation of the index by its name, as the person, and returns what the server answers. It runs at once, with no confirmation. The app's help is a read too: `base.help.get`.",
  parameters: { type: 'object', properties: OPERATION_INPUT, required: ['operation'], additionalProperties: false },
};

/** `hub_write`, with the example of its card's sentence in the person's language: given one in Spanish alone, the model
 *  wrote the sentence in Spanish to a person in English. */
const writeTool = (t: Translate) => ({
  name: 'hub_write',
  description:
    'Runs one write operation of the index by its name, as the person, with an input that fits its types. What runs is `input`; `summary` is only the sentence the person reads on the card, above what will be sent, before they say yes or no: never ask for confirmation in your text.',
  parameters: {
    type: 'object',
    properties: {
      ...OPERATION_INPUT,
      summary: {
        type: 'string',
        description: `One short sentence in the person's language that says what will be done with its main data, as a person would say it, with no ids nor names of fields: «${t('base.assistant.card.summaryExample')}».`,
      },
    },
    required: ['operation', 'input', 'summary'],
    additionalProperties: false,
  },
});

/** How a call ended, and the file it answered with, which goes under the answer. */
type Ended = Pick<RanOperation, 'outcome' | 'reason'> & { handed?: HandedFile };

/** The reply that tells the model `answer` and leaves the receipt of `asked` as it `ended`. */
function replied({ operation, kind, app, app_name }: Asked, answer: unknown, { handed, ...ended }: Ended) {
  return pageReply({ answer, ran: { operation, kind, app, app_name, ...ended }, ...(handed ? { handed } : {}) });
}

const cancelled = (asked: Asked) => replied(asked, { error: NOT_CONFIRMED }, { outcome: 'cancelled' });

/** Why it did not run: the API's own answer or, for a call that could not even be sent, what its input lacks. */
function failed(asked: Asked, error: unknown) {
  if (!(error instanceof ApiError)) {
    const message = error instanceof Error ? error.message : String(error);
    return replied(asked, { error: { code: 'invalid_payload', message } }, { outcome: 'error' });
  }
  const { status, code, message, fields } = error;
  const told = { error: { code, message, ...(fields ? { fields } : {}) } };
  if (status === 401 || status === 403) return replied(asked, told, { outcome: 'refused' });
  const answer = asked.kind === 'command' ? { ...told, note: WRITE_REFUSED } : told;
  return replied(asked, answer, { outcome: 'error', reason: { [document.documentElement.lang.split('-')[0]]: message } });
}

/** Calls the operation; a refusal a manager can lift asks for the approval first. A file it answers with goes to the
 *  person, under the answer, and the model hears the rest. */
async function called(client: LiveClient, asked: Asked, ask?: AskApproval) {
  const { operation, input } = asked;
  const api = client.api as unknown as AnyOperation;
  try {
    const result = await withApproval(() => api.call(operation, input), ask ? { ask } : {});
    const file = readFile(result);
    const told = answerTold(file?.told ?? result, await asked.marks, businessWords(client));
    return replied(asked, { operation, ...told, result: cutResult(told.result, input) }, { outcome: 'ok', handed: file?.handed });
  } catch (error) {
    return questionOf(error) ? cancelled(asked) : failed(asked, error);
  }
}

/** What the model asked for of `operations`, with the tool that reads or the one that writes (`kind`). */
function askedOf({ operation: said, input }: Record<string, unknown>, kind: Asked['kind'], { operations, me }: { operations: Operations; me: SessionMe | undefined }): Asked {
  const operation = operationNamed(said, operations);
  const known = operations.find(({ name }) => name === operation);
  if (!known) throw new Error(`"${operation}" is not an operation of the index: nothing was done.`);
  if (known.kind !== kind) throw new Error(known.kind === 'query' ? 'This operation reads: use hub_read.' : 'This operation writes: use hub_write.');
  const app = operation.split('.')[0];
  const app_name = app === 'base' ? 'ERPlora' : (me?.menu.find(({ id }) => id === app)?.label ?? app);
  return { operation, input: withoutDays((input ?? {}) as Asked['input']), kind, app, app_name };
}

/** The sentence the person reads on the card, which every write needs. */
function summaryOf({ summary }: Record<string, unknown>): string {
  if (typeof summary !== 'string' || !summary.trim()) {
    throw new Error('The write needs `summary`, the sentence the person reads on the card: nothing was done. Call it again with it.');
  }
  return summary;
}

/** The tools of the screen, made once: they keep the numbers of the last reading from one round to the next, and the
 *  texts they left in its boxes, which a write that sends one empties. */
function screenOf(router: () => Router) {
  const drafts = new Drafts();
  let tools: AssistantPageTool[] | undefined;
  return { drafts, tools: () => (tools ??= screenTools(router(), drafts)) };
}

/** The mode's part of `configureAssistant`; `ask` is a test's own. */
export function assistantBrowser({ me, router, t }: AssistantPage, ask?: AskApproval): AssistantBrowser {
  const screen = screenOf(router);
  const attempts = attemptKeys();
  const appsLines = appsTold();
  const marksOf = answerMarks();
  const reach = roleReach();
  const catalog = operationsCatalog();

  const asking = async (client: LiveClient, args: Record<string, unknown>, kind: Asked['kind']) => askedOf(args, kind, { operations: await catalog.operations(client), me: me() });

  async function written(client: LiveClient, args: Record<string, unknown>, { confirm, files }: PageCall) {
    const asked = await asking(client, args, 'command');
    if (reach.denies(asked.operation)) return replied(asked, { error: ROLE_DENIED }, { outcome: 'refused' });
    const summary = summaryOf(args);
    const keyed = attempts.keyed(asked);
    const shown = { ...asked, input: withAttachments(withoutKeys(asked.operation, asked.input), files, attachedName) };
    const words = await cardWords(client, asked.operation, t);
    const { accepted } = await confirm(await writeCard(shown, summary, words));
    if (!accepted) return cancelled(asked);
    const reply = await called(client, { ...asked, input: withAttachments(keyed, files, attachedContent), marks: Promise.resolve(words.answer) }, ask);
    attempts.ended(asked, reply);
    if (reply.parts.ran?.outcome === 'ok') screen.drafts.sent(asked.input);
    return reply;
  }

  const read = (client: LiveClient, asked: Asked) => called(client, { ...asked, marks: marksOf(client, asked.operation) }, ask);

  const hubTools = (client: LiveClient): AssistantPageTool[] => [
    { ...DESCRIBE, run: async ({ app, operations }) => contractsOf(client, String(app), (operations as unknown[] | undefined)?.map(String)) },
    { ...READ, run: async (args) => read(client, await asking(client, args, 'query')) },
    { ...writeTool(t), run: async (args, _signal, call) => written(client, args, call) },
  ];

  return {
    turnUrl: '/api/assistant/browser/turn',
    async context(client) {
      const session = me();
      const told = await catalog.index(client);
      const index = [told, screenIndex(session?.menu ?? []), await appsLines(client, session)].filter(Boolean).join('\n\n');
      const said = instructions(session?.language ?? 'en', businessZoneNow(client), await reach.told(client));
      return { instructions: said, index, operations: await catalog.operations(client) };
    },
    tools: (client) => [...hubTools(client), ...screen.tools()],
  };
}
