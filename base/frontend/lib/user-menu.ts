// base's user menu: «Profile» (the person's page in this hub); «Switch user» while this device offers it (a shared till
// of a business that asks, with somebody who has a PIN); then, only in a session opened with the account, which has an
// account for support to answer to, erplora.com's page (a new tab; the system browser in the installed app), «Support»
// and «Report a problem». The sign out is the entry point's.
import { type ShellUserMenu, type ShellUserMenuItem } from '@erplora/ui/shell';
import { type StreamManager } from '@erplora/ui/sdk';
import { shallowReactive } from 'vue';

import type { SessionIdle } from '../operations/access';
import { readAccess, type ShellAccess } from './access';
import { type HubHome, readJsonBlock } from './embedded';
import { openReportProblem } from './report-problem';

const PROFILE: ShellUserMenuItem = { id: 'profile', labelKey: 'base.userMenu.profile', icon: 'ion:person-circle-outline', to: '/profile' };
const SWITCH_USER: ShellUserMenuItem = { id: 'switch-user', labelKey: 'base.userMenu.switchUser', icon: 'ion:people-outline', to: '/switch-user' };

function entries(home: HubHome, switchUser: boolean): ShellUserMenuItem[] {
  const own = switchUser ? [PROFILE, SWITCH_USER] : [PROFILE];
  if (!home.account_url) return own;
  return [
    ...own,
    { id: 'account', labelKey: 'base.userMenu.account', icon: 'ion:person-outline', href: home.account_url },
    { id: 'support', labelKey: 'base.userMenu.support', icon: 'ion:headset-outline', to: '/support' },
    { id: 'report', labelKey: 'base.userMenu.reportProblem', icon: 'ion:chatbubbles-outline', run: openReportProblem },
  ];
}

export interface HubUserMenu {
  menu: ShellUserMenu;
  /** From the mounted shell on, «Switch user» comes and goes as `base.session.idle` says; returns the function that
   *  stops following it. */
  follow: (stream: Pick<StreamManager, 'subscribe'>) => () => void;
}

/**
 * The menu from `hub-home` (without it, no hub: only the sign out). Its entries are a reactive list, which the shell's
 * menu paints as it changes: somebody who chooses a PIN on another device, or a PIN pad turned on, brings «Switch user»
 * to a till already open. Only a session in the hub follows it: the live stream refuses a page without one.
 */
export function hubUserMenu(doc: Document, logout: () => void | Promise<void>): HubUserMenu {
  const home = readJsonBlock<HubHome & { access?: ShellAccess }>('hub-home', doc);
  if (!home) return { menu: { logout }, follow: () => () => undefined };
  let offered = readAccess(doc).switch_user;
  const items = shallowReactive(entries(home, offered));
  const follow: HubUserMenu['follow'] = (stream) => {
    if (!home.access) return () => undefined;
    return stream.subscribe('base.session.idle', {}, (event) => {
      // A read that fails keeps the menu the till had.
      if (event.type !== 'result') return;
      const now = (event.data as SessionIdle).switch_user;
      if (now === offered) return;
      offered = now;
      items.splice(0, items.length, ...entries(home, offered));
    });
  };
  return { menu: { items, logout }, follow };
}
