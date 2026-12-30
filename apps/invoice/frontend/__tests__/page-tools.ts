// `@erplora/ui/components` with `useAssistantPageTools` caught for the test, for a page's hoisted `vi.mock` (imported
// dynamically from its callback): what the page offers the assistant now, what a turn carries of it, and the run of its
// first tool.
import type { AssistantPageTool } from '@erplora/ui/components';
import { type MaybeRefOrGetter, toValue } from 'vue';

import { pageCall } from '../../../../base/frontend/__tests__/page-call';

/** The call a page's tool answers, as the chat hands it over. */
export const PAGE_CALL = pageCall();

let caught: MaybeRefOrGetter<readonly AssistantPageTool[]> = [];

export async function componentsCatchingPageTools(importOriginal: () => Promise<unknown>) {
  const useAssistantPageTools = (tools: MaybeRefOrGetter<readonly AssistantPageTool[]>) => {
    caught = tools;
  };
  return { ...((await importOriginal()) as object), useAssistantPageTools };
}

/** Before mounting another page: nothing offered. */
export const forgetPageTools = () => (caught = []);

/** The names of the tools the page offers now. */
export const offered = () => toValue(caught).map((tool) => tool.name);

/** What the page's first tool says of the page now, which the model hears beside the person's next message. */
export const saidOfPage = () => toValue(caught)[0].now?.();

/** What the page's first tool answers to `args`. */
export const proposeOnPage = (args: Record<string, unknown>) => toValue(caught)[0].run(args, new AbortController().signal, PAGE_CALL);
