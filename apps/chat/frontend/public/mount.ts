// The chat page's light bundle on the page base's public door serves (`base/public_page.py`): the SDK's config and the
// door's block come from the page's HTML; Trusted Types admits only Google's scripts, and only while reCAPTCHA checks the
// page's messages; the page mounts on the HTML's `<main data-ep-page>`, in the page's language, with the link of its
// address and whether it is the frame of the website's chat window.
import { readSpaConfig } from '@erplora/ui/sdk';
import { type App, createApp } from 'vue';

import { doorScriptOrigins } from '../../../../base/frontend/lib/public-door';
import { inTheWindow } from '../../../../base/frontend/lib/public-window';
import { linkOf } from '../composables/useConversationKey';
import { openDoor } from '../lib/door';
import { installTrustedTypesPolicy, stopGhostClicks } from '../lib/ui-parts';
import ChatPage from './ChatPage.vue';
import { chatPageI18n } from './i18n';

/** The page's app, mounted; `null` on a page without its main. */
export function mountChatPage(): App | null {
  const main = document.querySelector<HTMLElement>('[data-ep-page]');
  if (!main) return null;
  installTrustedTypesPolicy(window, import.meta.env.DEV, doorScriptOrigins(document));
  // The Hub's shell does this for every other screen; this page mounts without it.
  stopGhostClicks(document);
  const config = readSpaConfig(document);
  const app = createApp(ChatPage, { door: openDoor(config), link: linkOf(window.location), framed: inTheWindow() });
  app.use(chatPageI18n(config.lang)).mount(main);
  return app;
}
