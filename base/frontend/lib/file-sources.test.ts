// The Hub's own place of files every file picker offers on Android: «Hub files», for whoever may see the business's
// files, in their language, with its window.
import type { ShellSession } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { hubFileSources } from './file-sources';

function session(permissions: string[]): ShellSession {
  return { can: (permission: string) => permissions.includes(permission) } as unknown as ShellSession;
}

const say = (key: string) => `«${key}»`;

describe('hubFileSources', () => {
  it('offers the Hub files, with their window, to whoever may see the files', () => {
    const [source, ...more] = hubFileSources(session(['base.view_files']), say)();
    expect(more).toEqual([]);
    expect([source.id, source.label, source.icon]).toEqual(['hub', '«base.hubFiles.title»', 'ion:folder-outline']);
    expect(source.window).toBeTruthy();
  });

  it('offers nothing to whoever may not see them', () => {
    expect(hubFileSources(session([]), say)()).toEqual([]);
  });

  it('follows the session and the language each time it is read', () => {
    const permissions = ref<string[]>([]);
    const live = { can: (permission: string) => permissions.value.includes(permission) } as unknown as ShellSession;
    let language = 'en';
    const sources = hubFileSources(live, (key) => `${language}:${key}`);
    expect(sources()).toEqual([]);
    permissions.value = ['base.view_files'];
    language = 'es';
    expect(sources().map((source) => source.label)).toEqual(['es:base.hubFiles.title']);
  });
});
