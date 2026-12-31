// The catalogue of operations, the one the assistant of the browser learns what there is from: the server reads it
// (`base.operation.*`).
import type { LiveClient } from '@erplora/ui/sdk';

import type { OperationsDescribed } from '../operations/catalog';
import { type Operations, operationsIn } from './assistant-index';

/** What `hub_describe` answers, as its description and the instructions tell the model. */
export const CONTRACTS_TOLD = {
  tool: "Returns the contract of an app's operations: what each one is for and the JSON Schema of the input it takes and the output it returns. Call it before the first read or write of an app; name the operations you need to keep it short. Its answer also lists in `choose_from` the other operations of the app with what each is for: when one of them does at once what would take several writes, use that one. Its `tasks` are what people do with those operations, each with what it calls, in order: before a task with more than one write, or when you do not know how the app does it, read its steps with `base.help.get` and `{\"app\": \"<app>\", \"flow\": \"<id>\"}`; one marked `(no steps)` has none.",
  rule: 'the contract of each operation, with what it is for and the JSON Schema of what it takes and returns, what its other operations are for and the tasks they are used in',
};

/** The index of the operations and what it names, as the server last told it; read when it is first needed and again with
 *  each message of the person. */
export function operationsCatalog() {
  let named: Operations | undefined;

  /** A line per app that is on, with its operations by entity. */
  async function index(client: LiveClient): Promise<string> {
    const told = (await client.api.call('base.operation.index', {})).index;
    named = operationsIn(told);
    return told;
  }

  async function operations(client: LiveClient): Promise<Operations> {
    if (!named) await index(client);
    return named ?? [];
  }

  return { index, operations };
}

/** The contracts of `app`, or only those of `operations`. */
export function contractsOf(client: LiveClient, app: string, operations: string[] = []): Promise<OperationsDescribed> {
  return client.api.call('base.operation.describe', { app, operations });
}
