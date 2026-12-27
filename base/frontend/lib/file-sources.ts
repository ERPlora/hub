// The Hub's own place of files that every file picker offers on Android (`createShell({ chrome: { fileSources } })`):
// «Hub files», the files of the business, for whoever may see them. The shell reads it inside a computed, so it follows
// the session and the person's language.
import type { FileSource } from '@erplora/ui/components';
import type { ShellSession } from '@erplora/ui/shell';

import { loadedComponent } from './app-components';

type Translate = (key: string) => string;

const VIEW_FILES = 'base.view_files';
const HubFilesWindow = loadedComponent(
  () => import('../components/HubFilesWindow.vue'),
  (error) => console.error('base: the window of the Hub files did not load', error),
);

export function hubFileSources(session: ShellSession, translate: Translate): () => FileSource[] {
  return () =>
    session.can(VIEW_FILES)
      ? [{ id: 'hub', label: translate('base.hubFiles.title'), icon: 'ion:folder-outline', window: HubFilesWindow }]
      : [];
}
