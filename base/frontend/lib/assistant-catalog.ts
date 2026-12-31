// The catalogue of operations as the assistant of the browser reads it from the server (`base.operation.*`), in place of
// the list and the types that come with the frontend.
import type { LiveClient } from '@erplora/ui/sdk';

import type { OperationsDescribed } from '../operations/catalog';

/** What `hub_describe` answers, as its description and the instructions tell the model. */
export const CONTRACTS_TOLD = {
  tool: "Returns the contract of an app's operations: what each one is for and the JSON Schema of the input it takes and the output it returns. Call it before the first read or write of an app; name the operations you need to keep it short. Its answer also lists in `choose_from` the other operations of the app with what each is for: when one of them does at once what would take several writes, use that one. Its `tasks` are what people do with those operations, each with what it calls, in order: before a task with more than one write, or when you do not know how the app does it, read its steps with `base.help.get` and `{\"app\": \"<app>\", \"flow\": \"<id>\"}`; one marked `(no steps)` has none.",
  rule: 'the contract of each operation, with what it is for and the JSON Schema of what it takes and returns, what its other operations are for and the tasks they are used in',
};

/** A line per app that is on, with its operations by entity. */
export async function catalogIndex(client: LiveClient): Promise<string> {
  return (await client.api.call('base.operation.index', {})).index;
}

/** The contracts of `app`, or only those of `operations`. */
export function describedByCatalog(client: LiveClient, app: string, operations: string[] = []): Promise<OperationsDescribed> {
  return client.api.call('base.operation.describe', { app, operations });
}
