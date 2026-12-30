// The assistant that works from the browser: its model asks for an operation and this page calls it, with the API and
// the session of the person, as any screen; what the person may not do, the API refuses. Every write asks first.
import {
  type AssistantBrowser,
  type AssistantCard,
  type AssistantField,
  type AssistantPageTool,
  type PageCall,
  pageReply,
  type RanOperation,
} from '@erplora/ui/components';
import { ApiError, isQueryRoute, type LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import type { Router } from 'vue-router';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import { type AskApproval, questionOf, withApproval } from './approval';
import { DEFINITION_FILES, definitionsOf } from './assistant-definitions';
import { operationIndex, operationNamed, operationsOf, screenIndex } from './assistant-index';
import { instructions } from './assistant-instructions';
import { cutResult } from './assistant-result-cut';
import { screenTools } from './screen/tools';
import { businessZoneNow } from './zone';

/** The page the assistant works in: the session of the person and the router of the app, there once it has started. */
export interface AssistantPage {
  me: () => SessionMe | undefined;
  router: () => Router;
}

/** An operation the model asked for, with the name of its app as the person knows it. */
interface Asked {
  operation: string;
  input: Record<string, unknown>;
  kind: RanOperation['kind'];
  app: string;
  app_name: string;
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

const OPERATION_INPUT = { operation: { type: 'string' }, input: { type: 'object' } };

const DESCRIBE = {
  name: 'hub_describe',
  description:
    "Returns the TypeScript types of the input and output of an app's operations: what exists and what each one takes and returns. Call it before the first read or write of an app; name the operations you need to keep it short.",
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

const WRITE = {
  name: 'hub_write',
  description:
    'Runs one write operation of the index by its name, as the person, with an input that fits its types. The person sees a card with what will be sent and says yes or no first: never ask for confirmation in your text.',
  parameters: { type: 'object', properties: OPERATION_INPUT, required: ['operation', 'input'], additionalProperties: false },
};

/** The reply that tells the model `answer` and leaves the receipt of `asked` as it `ended`. */
function replied({ operation, kind, app, app_name }: Asked, answer: unknown, ended: Pick<RanOperation, 'outcome' | 'reason'>) {
  return pageReply({ answer, ran: { operation, kind, app, app_name, ...ended } });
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
  return replied(asked, told, { outcome: 'error', reason: { [document.documentElement.lang.split('-')[0]]: message } });
}

/** Calls the operation; a refusal a manager can lift asks for the approval first. */
async function called(client: LiveClient, asked: Asked, ask?: AskApproval) {
  const { operation, input } = asked;
  const api = client.api as unknown as AnyOperation;
  try {
    const result = await withApproval(() => api.call(operation, input), ask ? { ask } : {});
    return replied(asked, { operation, result: cutResult(result, input) }, { outcome: 'ok' });
  } catch (error) {
    return questionOf(error) ? cancelled(asked) : failed(asked, error);
  }
}

function kindOf(value: unknown): AssistantField['kind'] {
  if (value === null) return 'empty';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'object') return 'object';
  return typeof value === 'boolean' ? 'bool' : 'text';
}

/** The card of a write: the operation and what will be sent, as it is. */
function cardOf({ operation, input, app, app_name }: Asked): AssistantCard {
  const fields = Object.entries(input).map(([name, value]) => ({ name, label: name, kind: kindOf(value), value, named: true }));
  return { operation, app, app_name, action: operation.split('.').at(-1) ?? '', risk: 'normal', fields, count: null, confirm_word: '', blocked: false };
}

/** The mode's part of `configureAssistant`; `ask` and `files` are a test's own. */
export function assistantBrowser({ me, router }: AssistantPage, ask?: AskApproval, files = DEFINITION_FILES): AssistantBrowser {
  /** Made once: they keep the numbers of the last reading of the screen from one round to the next. */
  let onScreen: AssistantPageTool[] | undefined;

  const offered = () => operationsOf(OPERATION_ROUTES, (me()?.apps ?? []).filter(({ state }) => state === 'on').map(({ label }) => label));
  const named = (name: unknown) => operationNamed(name, offered());

  function askedOf(args: Record<string, unknown>, kind: Asked['kind']): Asked {
    const operation = named(args.operation);
    if (!Object.hasOwn(OPERATION_ROUTES, operation)) throw new Error(`"${operation}" is not an operation of the index: nothing was done.`);
    const actual = isQueryRoute(OPERATION_ROUTES[operation]) ? 'query' : 'command';
    if (actual !== kind) throw new Error(actual === 'query' ? 'This operation reads: use hub_read.' : 'This operation writes: use hub_write.');
    const app = operation.split('.')[0];
    const app_name = app === 'base' ? 'ERPlora' : (me()?.menu.find(({ id }) => id === app)?.label ?? app);
    return { operation, input: (args.input ?? {}) as Asked['input'], kind, app, app_name };
  }

  async function written(client: LiveClient, asked: Asked, confirm: PageCall['confirm']) {
    const { accepted } = await confirm(cardOf(asked));
    return accepted ? called(client, asked, ask) : cancelled(asked);
  }

  const hubTools = (client: LiveClient): AssistantPageTool[] => [
    { ...DESCRIBE, run: async ({ app, operations }) => definitionsOf(String(app), (operations as unknown[] | undefined)?.map(String), files) },
    { ...READ, run: async (args) => called(client, askedOf(args, 'query'), ask) },
    { ...WRITE, run: async (args, _signal, { confirm }) => written(client, askedOf(args, 'command'), confirm) },
  ];

  return {
    turnUrl: '/api/assistant/browser/turn',
    async context(client) {
      const session = me();
      const operations = offered();
      const index = [operationIndex(operations), screenIndex(session?.menu ?? [])].filter(Boolean).join('\n\n');
      return { instructions: instructions(session?.language ?? 'en', businessZoneNow(client)), index, operations };
    },
    tools: (client) => [...hubTools(client), ...(onScreen ??= screenTools(router()))],
  };
}
