// The shell's bar carries Back on every screen but Home, and it is the screen's only way back: no screen paints its own
// «← Back» in its content, also not beside a «not found» notice (the bar's Back is right above it). This guard reads
// the template of every screen a route opens in the shell's frame and fails on an element that steps back
// (`router-direction="back"`, `router.back()`, `router.go(…)`), that leads where the bar's Back leads (the page's
// `back-href`, or else the screen its route hangs from, deduced as the bar deduces it), or a button that paints the
// back arrow (`←`, `arrow-back`). A step back inside a sheet, a dialog or a wizard is no screen's Back: those live in
// components, which this guard does not read.
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';
import type { Router } from 'vue-router';

import { parentPath } from '../../packages/ui/src/shell/topbar-back';
import { hubScreenRoutes } from './__tests__/framed-screens';
import { HUB } from './__tests__/frontend-sources';
import { ATTRIBUTE, DIRECTIVE, elements, propOf, TEXT, type TemplateNode, templateRoot } from './__tests__/template-ast';

const OWN_BACK =
  "a screen's way back is the bar's Back alone: take the screen's own back button out (a notice such as «not found» " +
  'keeps its words, the bar takes the person back)';

/** Where the bar's Back of a screen leads: what its `AppPage` passes as `back-href` (a value or the source of a
 *  binding), else the screen its route hangs from. */
export interface BackTarget {
  path?: string;
  binding?: string;
}

const LINKS = ['router-link', 'to', 'href'];
const BUTTONS = new Set(['ion-button', 'IonButton', 'button', 'a', 'router-link', 'RouterLink', 'ion-item', 'IonItem']);
const PRESSES = new Set(['click', 'press']);
const STEPS_BACK = /\b\w*[Rr]outer\.(?:back|go)\(/;
const NAVIGATES = /\b\w*[Rr]outer\.(?:push|replace|navigate)\(\s*([^)]*?)\s*\)/g;

const unquoted = (source: string): string => source.replace(/^(['"`])(.*)\1$/, '$2');

/** Whether `source` (a binding or a handler's argument) names `target`: its value written out, or its binding. */
function names(source: string, target: BackTarget): boolean {
  const trimmed = source.trim();
  return (target.binding !== undefined && trimmed === target.binding) || unquoted(trimmed) === target.path;
}

/** What `node` does when pressed: its `@click` and `@press` handlers (a component's own events, such as `@deleted`, are
 *  what follows an action, not a way back). */
function pressHandlers(node: TemplateNode): string[] {
  return (node.props ?? [])
    .filter((prop) => prop.type === DIRECTIVE && prop.name === 'on' && PRESSES.has(prop.arg?.content ?? ''))
    .map((prop) => prop.exp?.content ?? '');
}

function paintsBackArrow(node: TemplateNode): boolean {
  return [...elements(node)].some(
    (inner) =>
      /arrow-back/.test(propOf(inner, 'name') ?? propOf(inner, 'icon') ?? '') ||
      (inner.children ?? []).some((child) => child.type === TEXT && (child.content ?? '').includes('←')),
  );
}

function stepsBack(node: TemplateNode, target: BackTarget): boolean {
  const direction = (node.props ?? []).find((prop) => prop.type === ATTRIBUTE && prop.name === 'router-direction');
  if (direction?.value?.content === 'back') return true;
  if (LINKS.some((name) => { const link = propOf(node, name); return link !== undefined && names(link, target); })) return true;
  return pressHandlers(node).some(
    (handler) => STEPS_BACK.test(handler) || [...handler.matchAll(NAVIGATES)].some((call) => names(call[1], target)),
  );
}

/** The lines of the template of `text` (the page `name`) whose element takes the person where the bar's Back does. */
export function ownBacks(text: string, name: string, route: BackTarget = {}): number[] {
  const root = templateRoot(text, name);
  if (!root) return [];
  const all = [...elements(root)];
  const page = all.find((node) => node.tag === 'AppPage');
  const written = page && propOf(page, 'back-href');
  const bound = page?.props?.some((prop) => prop.type === DIRECTIVE && prop.arg?.content === 'back-href');
  const target: BackTarget = written === undefined ? route : bound ? { binding: written } : { path: written };
  return all
    .filter((node) => node.tag !== 'AppPage' && (stepsBack(node, target) || (BUTTONS.has(node.tag ?? '') && paintsBackArrow(node))))
    .map((node) => node.loc.start.line)
    .filter((line, index, lines) => lines.indexOf(line) === index);
}

describe('guardrail: the bar’s Back is a screen’s only way back', () => {
  const planted = [
    '<script setup lang="ts">',
    "const LIST = '/demo/items';",
    '</script>',
    '<template>',
    '  <AppPage :title="t(\'x\')" back-href="/demo/items">',
    '    <ion-button router-link="/demo/items">{{ $t(\'x.all\') }}</ion-button>',
    '    <ion-button fill="clear" router-link="/demo/other" router-direction="back">Other</ion-button>',
    '    <IonButton @click="router.push(\'/demo/items\')">{{ $t(\'x.back\') }}</IonButton>',
    '    <button type="button" @click="router.back()">Back</button>',
    '    <ion-button fill="clear" router-link="/demo/other">← {{ $t(\'x.back\') }}</ion-button>',
    '    <ion-button @click="open"><HubIcon slot="start" name="ion:arrow-back-outline" />{{ $t(\'x.back\') }}</ion-button>',
    '    <router-link to="/demo/items">{{ $t(\'x.list\') }}</router-link>',
    '    <ion-button router-link="/demo/items/new">{{ $t(\'x.new\') }}</ion-button>',
    '    <ion-button @click="router.push(`/demo/items/${id}`)">{{ $t(\'x.open\') }}</ion-button>',
    '    <ion-button @click="day -= 1"><HubIcon slot="icon-only" name="ion:chevron-back-outline" /></ion-button>',
    '    <ion-button @click="emit(\'back\')">{{ $t(\'x.step\') }}</ion-button>',
    '    <ListConfirm @deleted="router.replace(\'/demo/items\')" />',
    '    <p>{{ $t(\'x.swipe\') }} ←</p>',
    '  </AppPage>',
    '</template>',
  ].join('\n');
  const file = join(HUB, 'apps', 'demo', 'frontend', 'pages', 'Planted.vue');

  it('finds every element that steps back or leads where the bar’s Back leads, and lets the rest be', () => {
    expect(ownBacks(planted, file)).toEqual([6, 7, 8, 9, 10, 11, 12]);
  });

  it('reads the bar’s target off a bound back-href, or else off the route', () => {
    const bound = planted.replace('back-href="/demo/items"', ':back-href="LIST"').replace("router.push('/demo/items')", 'router.push(LIST)');
    expect(ownBacks(bound, file)).toEqual([7, 8, 9, 10, 11]);
    const deduced = planted.replace(' back-href="/demo/items"', '');
    expect(ownBacks(deduced, file, { path: '/demo/items' })).toEqual([6, 7, 8, 9, 10, 11, 12]);
    expect(ownBacks(deduced, file)).toEqual([7, 9, 10, 11]);
  });

  it('no screen of base or of an app paints its own way back', () => {
    const routes = hubScreenRoutes();
    const router = { getRoutes: () => routes.map(({ path }) => ({ path })) } as unknown as Router;
    const found = routes
      .filter((route) => route.framed)
      .flatMap((route) => {
        const parent = parentPath(router, { path: route.path, matched: [{ path: route.path }] }, '/');
        const lines = ownBacks(readFileSync(route.page, 'utf8'), route.page, { path: parent });
        return lines.map((line) => `${relative(HUB, route.page)}:${line}`);
      });
    expect(routes.length).toBeGreaterThan(80);
    expect([...new Set(found)], OWN_BACK).toEqual([]);
  });
});
