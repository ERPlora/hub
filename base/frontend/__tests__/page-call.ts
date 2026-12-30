// The call a page's tool answers, as the chat hands it over: a person who says yes to its card, unless the test says
// otherwise.
import type { PageCall } from '@erplora/ui/components';

export function pageCall(over: Partial<PageCall> = {}): PageCall {
  return { call_id: 'p1', continuation: null, read: [], attached: false, files: [], confirm: async () => ({ call_id: 'p1', accepted: true }), ...over };
}
