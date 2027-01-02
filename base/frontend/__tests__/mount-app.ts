// What every app's `mount-<app>.ts` writes the same way over `mountInShell`: the person signed in and the mount
// function. The app keeps its own data: its path, its people's permissions, its words and its helpers.
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';
import type { Router } from 'vue-router';

import { withMenu } from './app-menu';
import { mountInShell, type ShellApp, type ShellMountOptions } from './mount-in-shell';

/** A test's options, and the browser's own history when it needs entries below the page (`browserAt`). */
export interface AppMountOptions extends ShellMountOptions {
  router?: Router;
}

/** Ana, signed in with `permissions` and the entries of `app`'s menu they open, in English. */
export function signedIn(app: string, permissions: string[]): SessionMe {
  return withMenu(app, { user: { id: 'u1', label: 'Ana' }, permissions, menu: [], apps: [], language: 'en' });
}

/** The `mount<App>` of an app's tests: `mountInShell` with what `app` sets once, under what each test says. */
export function appMount(app: ShellApp) {
  return (component: Component, options: AppMountOptions = {}) =>
    mountInShell(component, options, { ...app, router: options.router ?? app.router });
}
