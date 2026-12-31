// The page the assistant of the browser works in, for a test: nobody's session unless it gives one, and a router with
// the start of the app alone.
import { createMemoryHistory, createRouter } from 'vue-router';

import type { AssistantPage } from '../lib/assistant-browser';

export function assistantPage(me: AssistantPage['me'] = () => undefined): AssistantPage {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] });
  return { me, router: () => router, t: (key) => key };
}
