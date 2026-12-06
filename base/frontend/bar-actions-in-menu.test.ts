// On a narrow page the bar lists the screen's actions in its «⋮», one row each with its icon and its words, as the
// options of a menu are. `TopbarButton` knows when it is listed there and paints its words; an `ion-button` of the
// screen's own that is its icon alone (`slot="icon-only"`) stays an icon in the menu, a row nobody can read until they
// press it. This guard reads the templates of base and of every app: an icon-only button of the screen's own in the
// `actions` slot of an `AppPage` or an `AppTopbar` fails. A button with words keeps them in the menu and is let be.
// What the bar lists also comes from components: the ones of its own a screen places among its actions and the bar's
// piece (`createShell({ chrome: { topbar } })` in frontend/main.ts), and what those draw in turn. An icon-only button of
// their own fails too, unless the component draws it on a wide page only, where the bar does not fold (`WIDE_ONLY`).
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, frontendSources, HUB, hubFrontends } from './__tests__/frontend-sources';
import { DIRECTIVE, elements, ELEMENT, propOf, type TemplateNode, templateRoot } from './__tests__/template-ast';

const AS_TOPBAR_BUTTON =
  "an action of the bar whose icon says it alone is a TopbarButton (@erplora/ui/shell): in the «⋮» of a narrow page it " +
  'is a row with its icon and its words';

/** `<path from the hub>#<data-testid>` of a button that a component the bar lists draws on a wide page only → why. A
 *  line that no longer matches fails: the list only shrinks. */
const WIDE_ONLY: Readonly<Record<string, string>> = {
  'apps/invoice/frontend/components/SheetMore.vue#sheet-more':
    'the sheet’s own «⋮», on a desktop and a tablet: on a narrow page the bar’s «⋮» is the only one (INVOICE-F39)',
};

const BARS = new Set(['AppPage', 'AppTopbar']);
/** The bar's piece, as frontend/main.ts gives it to the shell. */
const BAR_PIECE = /topbar:\s*defineAsyncComponent\(\(\) => import\('([^']+\.vue)'\)\)/;
/** A component of its own: a `.vue` imported by a relative path. */
const OWN_COMPONENT = /^import\s+(\w+)\s+from\s+'(\.{1,2}\/[^']+\.vue)';/gm;
const BUTTONS = new Set(['ion-button', 'IonButton']);

const isActionsSlot = (node: TemplateNode): boolean =>
  node.type === ELEMENT &&
  node.tag === 'template' &&
  (node.props ?? []).some((prop) => prop.type === DIRECTIVE && prop.name === 'slot' && prop.arg?.content === 'actions');

const isIconOnly = (button: TemplateNode): boolean =>
  [...elements(button)].some((inner) => inner !== button && propOf(inner, 'slot') === 'icon-only');

const ownIconOnly = (nodes: TemplateNode[]): TemplateNode[] => nodes.filter((node) => BUTTONS.has(node.tag ?? '') && isIconOnly(node));

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** The elements of `text` (the `.vue` `file`) inside the actions of its bar. */
function barActions(text: string, file: string): TemplateNode[] {
  const root = file.endsWith('.vue') ? templateRoot(text, file) : undefined;
  if (!root) return [];
  return [...elements(root)]
    .filter((node) => BARS.has(node.tag ?? ''))
    .flatMap((bar) => (bar.children ?? []).filter(isActionsSlot))
    .flatMap((slot) => [...elements(slot)]);
}

/** The files of the components of its own that `text` (the `.vue` `file`) draws among `nodes`. */
function ownComponents(text: string, file: string, nodes: TemplateNode[]): string[] {
  const imported = [...text.matchAll(OWN_COMPONENT)].map(([, name, path]) => ({ name, path: resolve(dirname(file), path) }));
  return imported.filter(({ name }) => nodes.some((node) => node.tag === name || node.tag === kebab(name))).map(({ path }) => path);
}

/** The `.vue` sources of a frontend folder; none when the app has no frontend. */
async function vueSources(dir: string): Promise<string[]> {
  try {
    return (await frontendSources(dir)).filter((file) => file.endsWith('.vue'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

/** The lines of `text` (the `.vue` `file`) where the actions of a screen's bar hold an icon-only button of its own. */
export function iconOnlyBarActions(text: string, file: string): number[] {
  return ownIconOnly(barActions(text, file)).map((node) => node.loc.start.line);
}

/** The components of its own that `text` (the `.vue` `file`) places among its bar's actions. */
export function barComponents(text: string, file: string): string[] {
  return ownComponents(text, file, barActions(text, file));
}

/** Each icon-only button of their own that `components` draw, and the components of their own they draw at any depth,
 *  as `<path from the hub>#<data-testid, or its line>`. */
export function iconOnlyInBarComponents(components: string[], read: (file: string) => string): string[] {
  const seen = new Set<string>();
  const found: string[] = [];
  const pending = [...components];
  for (let file = pending.pop(); file !== undefined; file = pending.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    const text = read(file);
    const root = templateRoot(text, file);
    const nodes = root ? [...elements(root)] : [];
    found.push(...ownIconOnly(nodes).map((node) => `${relative(HUB, file)}#${propOf(node, 'data-testid') ?? node.loc.start.line}`));
    pending.push(...ownComponents(text, file, nodes));
  }
  return found.sort();
}

describe('the actions of a screen’s bar read their words in its «⋮»', () => {
  const planted = [
    '<template>',
    '  <AppPage :title="$t(\'x.title\')">',
    '    <template #actions>',
    '      <ion-button :aria-label="$t(\'x.new\')" :title="$t(\'x.new\')"><HubIcon slot="icon-only" name="ion:add-outline" /></ion-button>',
    '      <IonButton :aria-label="$t(\'x.print\')" :title="$t(\'x.print\')"><HubIcon slot="icon-only" name="ion:print-outline" /></IonButton>',
    '      <template v-if="editing">',
    '        <ion-button :aria-label="$t(\'x.undo\')" :title="$t(\'x.undo\')"><HubIcon slot="icon-only" name="ion:arrow-undo-outline" /></ion-button>',
    '      </template>',
    '      <TopbarButton icon="ion:trash-outline" :label="$t(\'x.delete\')" @press="remove" />',
    '      <ion-button><HubIcon slot="start" name="ion:create-outline" />{{ $t(\'x.edit\') }}</ion-button>',
    '    </template>',
    '    <ion-button :aria-label="$t(\'x.more\')" :title="$t(\'x.more\')"><HubIcon slot="icon-only" name="ion:add-outline" /></ion-button>',
    '    <SettingsCard><template #actions><ion-button :aria-label="$t(\'x.add\')"><HubIcon slot="icon-only" name="ion:add" /></ion-button></template></SettingsCard>',
    '  </AppPage>',
    '</template>',
  ].join('\n');
  const file = join(HUB, 'apps', 'demo', 'frontend', 'pages', 'Planted.vue');

  it('finds every icon-only button of the screen’s own in the bar’s actions, and lets the rest be', () => {
    expect(iconOnlyBarActions(planted, file)).toEqual([4, 5, 7]);
    expect(iconOnlyBarActions(planted.replace('<AppPage', '<AppTopbar').replace('</AppPage>', '</AppTopbar>'), file)).toEqual([4, 5, 7]);
  });

  it('no screen of base or of an app puts an icon-only button of its own on the bar', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), iconOnlyBarActions);
    expect(found, AS_TOPBAR_BUTTON).toEqual({});
  });

  it('follows the components of its own that the bar lists, at any depth, and only those', () => {
    const at = (folder: string, name: string): string => join(HUB, 'apps', 'demo', 'frontend', folder, `${name}.vue`);
    const [page, more, inner, body] = [at('pages', 'Planted'), at('components', 'PlantedMore'), at('components', 'PlantedInner'), at('components', 'PlantedBody')];
    const iconOnly = (id: string): string =>
      `<ion-button data-testid="${id}" :aria-label="x" :title="x"><HubIcon slot="icon-only" name="ion:add-outline" /></ion-button>`;
    const files: Record<string, string> = {
      [page]: [
        '<script setup lang="ts">',
        "import PlantedBody from '../components/PlantedBody.vue';",
        "import PlantedMore from '../components/PlantedMore.vue';",
        '</script>',
        '<template>',
        '  <AppPage :title="x">',
        '    <template #actions><planted-more /></template>',
        '    <PlantedBody />',
        '  </AppPage>',
        '</template>',
      ].join('\n'),
      [more]: [
        '<script setup lang="ts">',
        "import PlantedInner from './PlantedInner.vue';",
        '</script>',
        `<template>${iconOnly('x-more')}<TopbarButton icon="ion:save-outline" :label="x" /><PlantedInner /></template>`,
      ].join('\n'),
      [inner]: `<template>${iconOnly('x-inner')}</template>`,
      [body]: `<template>${iconOnly('x-body')}</template>`,
    };
    const placed = barComponents(files[page], page);
    expect(placed).toEqual([more]);
    expect(iconOnlyInBarComponents(placed, (file) => files[file])).toEqual([
      'apps/demo/frontend/components/PlantedInner.vue#x-inner',
      'apps/demo/frontend/components/PlantedMore.vue#x-more',
    ]);
  });

  it('no component the bar lists draws an icon-only button of its own, save on a wide page only', async () => {
    const piece = BAR_PIECE.exec(readFileSync(join(HUB, 'frontend', 'main.ts'), 'utf8'))?.[1];
    expect(piece, 'the bar’s piece, given to createShell in frontend/main.ts').toBeDefined();
    const sources = await Promise.all(hubFrontends({ ui: false }).map(({ dir }) => vueSources(dir)));
    const placed = sources.flat().flatMap((file) => barComponents(readFileSync(file, 'utf8'), file));
    const listed = [resolve(HUB, 'frontend', piece ?? ''), ...placed];
    expect(listed, 'the bar lists base’s piece').toContain(join(HUB, 'base', 'frontend', 'components', 'TopbarChrome.vue'));
    const found = iconOnlyInBarComponents(listed, (file) => readFileSync(file, 'utf8'));
    expect(found.filter((key) => !(key in WIDE_ONLY)), AS_TOPBAR_BUTTON).toEqual([]);
    expect(Object.keys(WIDE_ONLY).filter((key) => !found.includes(key)), 'listed as drawn on a wide page only, and no longer there').toEqual([]);
  });
});
