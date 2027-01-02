import type { LiveClient } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef, shallowRef } from 'vue';
import { useRoute } from 'vue-router';

import type { AppHelpOut, HelpFlowOut, HelpScreenOut } from '../../../frontend/generated/operation-types/base';
import { type HubHome, readJsonBlock } from './embedded';

declare module 'vue-router' {
  interface RouteMeta {
    /** A screen of the Hub itself with help of its own (`base/platform_screens.py`). */
    help?: boolean;
  }
}

/** The app whose help is the one of the Hub's own screens, and the name it goes by until it is read. */
export const PLATFORM = 'base';
export const PLATFORM_NAME = 'ERPlora';

/** Whether the help window of the screen in view (HelpEntry, beside the pane) is open. */
export const helpOpen = shallowRef(false);

/** Asks for the help of the screen in view: the bar's «?», or its row of «⋮» on a narrow page (HelpButton). */
export function openHelp(): void {
  helpOpen.value = true;
}

/** The app whose help the screen in view shows (the Hub's own, on its screens with help), and whether this person can
 *  read it: its help is ready (`hub-home`'s `help_apps`) and they may see Home. */
export function useScreenHelp(): { app: ComputedRef<string | undefined>; available: ComputedRef<boolean> } {
  const route = useRoute();
  const session = useSession();
  const ready = readJsonBlock<HubHome & { help_apps?: string[] }>('hub-home')?.help_apps ?? [];
  const app = computed(() => route.meta.app ?? (route.meta.help ? PLATFORM : undefined));
  const available = computed(() => !!app.value && ready.includes(app.value) && session.can('base.view_home'));
  return { app, available };
}

export interface HelpFlowGroup {
  screen: HelpScreenOut;
  flows: HelpFlowOut[];
}

/** What the window's content takes and hands on to its list of tasks: the help, the tab in view and the module's icon. */
export interface HelpViewProps {
  help: AppHelpOut;
  current?: HelpScreenOut;
  icon: string;
}

/** What both report: the title of the task last opened and the screen a link of the help goes to. */
export interface HelpViewEmits {
  expand: [title: string];
  go: [path: string];
}

const normalizedPath = (path: string): string => (path === '/' ? path : path.replace(/\/+$/, ''));

export function resolveScreen(screens: HelpScreenOut[], routePath: string): HelpScreenOut | undefined {
  const path = normalizedPath(routePath);
  return screens
    .filter((screen) => {
      const prefix = normalizedPath(screen.path);
      return path === prefix || path.startsWith(`${prefix}/`);
    })
    .sort((one, other) => other.path.length - one.path.length)[0];
}

/** The Hub's own screen in view: `pattern` is its route with the parameters unread. A hash that names no tab of the page
 *  opens the page's first tab, as the page itself does. */
export function resolvePlatformScreen(screens: HelpScreenOut[], pattern: string, hash: string): HelpScreenOut | undefined {
  const tabs = screens.filter((screen) => screen.path.split('#')[0] === pattern);
  return tabs.find((screen) => screen.path === `${pattern}${hash}`) ?? tabs[0];
}

const folded = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();

export function flowMatches(flow: HelpFlowOut, query: string): boolean {
  const needle = folded(query.trim());
  return !needle || folded(`${flow.title}\n${flow.steps}`).includes(needle);
}

const UNLISTED_SCREEN: HelpScreenOut = { id: 'unlisted', title: '', path: '', text: '' };

export function organizeFlows(help: AppHelpOut, currentId: string | undefined, query: string): HelpFlowGroup[] {
  const ordered = [...help.screens].sort((one) => (one.id === currentId ? -1 : 0));
  const groups = ordered.flatMap((screen) => {
    const flows = help.flows.filter((flow) => flow.screens.includes(screen.id) && flowMatches(flow, query));
    return flows.length ? [{ screen, flows }] : [];
  });
  const listed = new Set(help.screens.map((screen) => screen.id));
  const unlisted = help.flows.filter(
    (flow) => flow.screens.every((id) => !listed.has(id)) && flowMatches(flow, query),
  );
  return unlisted.length ? [...groups, { screen: UNLISTED_SCREEN, flows: unlisted }] : groups;
}

const cache = new Map<string, AppHelpOut>();

export function resetHelpCache(): void {
  cache.clear();
}

export function createHelpStore(client: LiveClient) {
  async function read(app: string, language: string): Promise<AppHelpOut> {
    const key = `${app}\0${language}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const answer = await client.api.call('base.help.get', { app });
    cache.set(key, answer);
    return answer;
  }

  return { read };
}

export interface QuestionContext {
  flow?: string;
  app: string;
  screen: string;
}

export function assistantQuestion(
  context: QuestionContext,
  templates: { flow: string; screen: string },
): string {
  if (context.flow) return templates.flow.replace('{title}', context.flow);
  return templates.screen.replace('{app}', context.app).replace('{screen}', context.screen);
}

let lastHelpQuestion = '';

export function writeAssistantQuestion(draft: string, question: string): string {
  const current = draft.trimEnd();
  const unedited = lastHelpQuestion.length > 0
    && (current === lastHelpQuestion || current.endsWith(`\n\n${lastHelpQuestion}`));
  const base = unedited ? current.slice(0, -lastHelpQuestion.length).trimEnd() : current;
  lastHelpQuestion = question;
  return base.trim() ? `${base}\n\n${question}` : question;
}
