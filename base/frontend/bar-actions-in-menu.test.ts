// On a narrow page the bar lists the screen's actions in its «⋮», one row each with its icon and its words, as the
// options of a menu are. `TopbarButton` knows when it is listed there and paints its words; an `ion-button` of the
// screen's own that is its icon alone (`slot="icon-only"`) stays an icon in the menu, a row nobody can read until they
// press it. This guard reads the templates of base and of every app: an icon-only button of the screen's own in the
// `actions` slot of an `AppPage` or an `AppTopbar` fails. A button with words keeps them in the menu and is let be.
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends } from './__tests__/frontend-sources';
import { DIRECTIVE, elements, ELEMENT, propOf, type TemplateNode, templateRoot } from './__tests__/template-ast';

const AS_TOPBAR_BUTTON =
  "an action of the bar whose icon says it alone is a TopbarButton (@erplora/ui/shell): in the «⋮» of a narrow page it " +
  'is a row with its icon and its words';

const BARS = new Set(['AppPage', 'AppTopbar']);
const BUTTONS = new Set(['ion-button', 'IonButton']);

const isActionsSlot = (node: TemplateNode): boolean =>
  node.type === ELEMENT &&
  node.tag === 'template' &&
  (node.props ?? []).some((prop) => prop.type === DIRECTIVE && prop.name === 'slot' && prop.arg?.content === 'actions');

const isIconOnly = (button: TemplateNode): boolean =>
  [...elements(button)].some((inner) => inner !== button && propOf(inner, 'slot') === 'icon-only');

/** The lines of `text` (the `.vue` `file`) where the actions of a screen's bar hold an icon-only button of its own. */
export function iconOnlyBarActions(text: string, file: string): number[] {
  if (!file.endsWith('.vue')) return [];
  const root = templateRoot(text, file);
  if (!root) return [];
  return [...elements(root)]
    .filter((node) => BARS.has(node.tag ?? ''))
    .flatMap((bar) => (bar.children ?? []).filter(isActionsSlot))
    .flatMap((slot) => [...elements(slot)])
    .filter((node) => BUTTONS.has(node.tag ?? '') && isIconOnly(node))
    .map((node) => node.loc.start.line);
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
});
