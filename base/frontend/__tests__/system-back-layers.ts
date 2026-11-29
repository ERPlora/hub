// What the tests of Android's Back share: Ionic's layers and the screen in the outlet, faked on the document.
import { afterEach, vi } from 'vitest';

export type FakeOverlay = HTMLElement & { overlayIndex: number; backdropDismiss?: boolean; dismiss: ReturnType<typeof vi.fn> };

export function presentOverlay(tag: string, opts: { backdropDismiss?: boolean; hidden?: boolean } = {}): FakeOverlay {
  // This file never registers Ionic's elements, but the selector is the real one: the fake wears the real tag name.
  const el = document.createElement(tag) as FakeOverlay;
  el.overlayIndex = 1;
  el.backdropDismiss = opts.backdropDismiss ?? true;
  el.dismiss = vi.fn(async () => {
    el.remove();
    return true;
  });
  if (opts.hidden) el.classList.add('overlay-hidden');
  document.body.appendChild(el);
  return el;
}

export type FakeMenu = HTMLElement & { isOpen: () => Promise<boolean>; close: ReturnType<typeof vi.fn> };

/** An `ion-menu` (the drawer): open, or still sliding in (Ionic shows it, `show-menu`, before `isOpen()` says so). */
export function openMenu(opts: { sliding?: boolean } = {}): FakeMenu {
  const menu = document.createElement('ion-menu') as unknown as FakeMenu;
  menu.isOpen = async () => !opts.sliding;
  menu.close = vi.fn(async () => true);
  if (opts.sliding) menu.classList.add('show-menu');
  document.body.appendChild(menu);
  return menu;
}

/** A screen in the outlet as the shell paints it: the topbar, with Back only on a detail view; `hidden` = left behind. */
export function screen(opts: { back?: boolean; hidden?: boolean } = {}): HTMLElement | null {
  let outlet = document.querySelector('ion-router-outlet');
  if (!outlet) outlet = document.body.appendChild(document.createElement('ion-router-outlet'));
  const page = document.createElement('div');
  page.className = opts.hidden ? 'ion-page ion-page-hidden' : 'ion-page';
  page.innerHTML = `<ion-header class="app-topbar"><ion-toolbar><ion-buttons slot="start">${
    opts.back ? '<ion-button data-testid="topbar-back"></ion-button>' : ''
  }</ion-buttons></ion-toolbar></ion-header>`;
  outlet.appendChild(page);
  return page.querySelector<HTMLElement>('[data-testid="topbar-back"]');
}

/** Each test leaves the page empty. */
export function freshEachTest(): void {
  afterEach(() => {
    document.body.innerHTML = '';
  });
}
