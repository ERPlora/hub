// base's piece at the end of the topbar (BASE-F92, BASE-F115): the assistant's sparkles and, where the screen has help
// ready, the help's «?». On a narrow page the shell's «⋮» lists it beside «My apps», so the bar keeps «⋮» and the bell,
// and there each one is a row («Assistant», «Help») that opens its panel or window once the menu has gone. Ionic keeps a popover presented while it plays its way out, and its focus trap pulls the
// keyboard back into it all that time: a box opened in that window lost the focus to a row (hub#1121). The double below
// plays that way out until the test lets it end (`finishLeaving`), as Ionic does after its animation.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Component, defineComponent, h, shallowRef, watch } from 'vue';

import { configureAssistant, createAssistant, installAssistant, useAssistant } from '@erplora/ui/components';

import TopbarMore from '../../../packages/ui/src/shell/TopbarMore.vue';
import { outOfTheApp } from '../__tests__/app-download';
import { assistantPage } from '../__tests__/assistant-page';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { flush, memoryStorage, mountBase, OWNER } from '../__tests__/mount-base';
import { HUB_ASSISTANT, hubAssistant } from '../lib/assistant-hub';
import { changeBusinessOpen } from '../lib/change-business';
import { helpOpen } from '../lib/help';
import TopbarChrome from './TopbarChrome.vue';

/** The popovers on their way out: each one ends when the test says so, then says `didDismiss`. */
const leaving: (() => void)[] = [];

vi.mock('@ionic/vue', async (importOriginal) => {
  const LeavingPopover = defineComponent({
    name: 'IonPopover',
    inheritAttrs: false,
    props: { isOpen: Boolean, event: { type: null, default: undefined } },
    emits: ['didDismiss'],
    setup(props, { attrs, emit, slots }) {
      const shown = shallowRef(props.isOpen);
      watch(
        () => props.isOpen,
        (open) => {
          if (open) {
            shown.value = true;
            return;
          }
          leaving.push(() => {
            shown.value = false;
            emit('didDismiss', new CustomEvent('didDismiss', { detail: { data: undefined, role: undefined } }));
          });
        },
      );
      return () => (shown.value ? h('div', { ...attrs, 'data-stub': 'ion-popover' }, slots.default?.()) : null);
    },
  });
  return { ...(await importOriginal<typeof import('@ionic/vue')>()), IonPopover: LeavingPopover };
});

/** Ionic's animation ends: every popover on its way out is gone and says so. */
async function finishLeaving(): Promise<void> {
  await flush();
  for (const done of leaving.splice(0)) done();
  await flush();
}

/** The shell's «⋮» listing base's piece, as the bar does on a narrow page. */
const InTheShellMenu = defineComponent(() => () => h(TopbarMore, null, { default: () => h(TopbarChrome) }));

const inTheMenu = (id: string) => document.querySelector<HTMLElement>(`[data-stub="ion-popover"] [data-testid="${id}"]`);

beforeEach(() => {
  installAssistant(createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined }));
});

afterEach(() => {
  leaving.length = 0;
  outOfTheApp();
  changeBusinessOpen.value = false;
  helpOpen.value = false;
  forgetHubHome();
  configureAssistant(HUB_ASSISTANT);
  vi.unstubAllGlobals();
  installAssistant(undefined);
  document.body.innerHTML = '';
});

describe('base’s piece of the topbar on a narrow page (767 px or less)', () => {
  it('is the assistant’s sparkles alone, with no menu of its own: the shell’s «⋮» is the one that folds it', async () => {
    const m = await mountBase(TopbarChrome);
    expect(m.wrapper.findAll('ion-button').map((button) => button.attributes('data-testid'))).toEqual(['assistant-button']);
    expect(m.wrapper.findAllComponents({ name: 'IonPopover' })).toHaveLength(0);
  });

  it('has the button of the assistant of the browser beside it where the business has that one too', async () => {
    embedHubHome({ assistant_browser: true });
    configureAssistant(hubAssistant(document, assistantPage()));
    const m = await mountBase(TopbarChrome);
    const buttons = m.wrapper.findAll('ion-button');
    expect(buttons.map((button) => button.attributes('data-testid'))).toEqual(['assistant-button', 'assistant-button-browser']);
    expect(buttons.map((button) => button.text())).toEqual(['', '']);
    expect(buttons.map((button) => button.attributes('title'))).toEqual(['Assistant', 'Assistant (API)']);
  });

  it('where the chat does not run on the server, the bar has one assistant: the one of the browser, with the sparkles', async () => {
    embedHubHome({ assistant_browser: true, assistant_server: false });
    configureAssistant(hubAssistant(document, assistantPage()));
    // The tab's own assistant, made from that configuration as the app makes it.
    installAssistant(undefined);
    const m = await mountBase(TopbarChrome);
    const buttons = m.wrapper.findAll('ion-button');
    expect(buttons.map((button) => [button.attributes('data-testid'), button.attributes('title'), button.text()])).toEqual([['assistant-button', 'Assistant', '']]);
    await buttons[0].trigger('click');
    expect([useAssistant().state.open, useAssistant().state.thread.mode]).toEqual([true, 'browser']);
  });

  it('listed in the shell’s «⋮», it is the row «Asistente», which opens the panel once the menu has gone (hub#1121)', async () => {
    const m = await mountBase(InTheShellMenu, { locale: 'es' });
    await m.wrapper.get('[data-testid="topbar-more"]').trigger('click');
    await flush();
    expect(inTheMenu('assistant-button')?.textContent?.trim()).toBe('Asistente');

    inTheMenu('assistant-button')!.click();
    await flush();
    // The menu is on its way out, and Ionic's focus trap is still in it: the panel waits.
    expect(useAssistant().state.open).toBe(false);
    await finishLeaving();
    expect(inTheMenu('assistant-button')).toBeNull();
    expect(useAssistant().state.open).toBe(true);
  });

  it('puts nothing on the bar for who may not use the assistant', async () => {
    const m = await mountBase(TopbarChrome, { session: { ...OWNER, permissions: [] } });
    expect(m.wrapper.findAll('ion-button')).toHaveLength(0);
  });
});

describe('base’s piece of the topbar inside the installed app', () => {
  const insideTheApp = () => {
    (window as { __TAURI__?: unknown }).__TAURI__ = { core: { invoke: vi.fn(async () => undefined) } };
  };

  it('is the assistant’s sparkles and then «Change business» (ERPlora/app HUB_APP-F04)', async () => {
    insideTheApp();
    const m = await mountBase(TopbarChrome);
    expect(m.wrapper.findAll('ion-button').map((button) => button.attributes('data-testid'))).toEqual([
      'assistant-button',
      'change-business-button',
    ]);
  });

  it('listed in the shell’s «⋮», «Cambiar de negocio» is a row that asks once the menu has gone', async () => {
    insideTheApp();
    const m = await mountBase(InTheShellMenu, { locale: 'es' });
    await m.wrapper.get('[data-testid="topbar-more"]').trigger('click');
    await flush();
    expect(inTheMenu('change-business-button')?.textContent?.trim()).toBe('Cambiar de negocio');

    inTheMenu('change-business-button')!.click();
    await flush();
    expect(changeBusinessOpen.value).toBe(false);
    await finishLeaving();
    expect(inTheMenu('change-business-button')).toBeNull();
    expect(changeBusinessOpen.value).toBe(true);
  });
});

describe('base’s piece of the topbar on a screen with its help ready', () => {
  const onTables = (component: Component = TopbarChrome) => {
    embedHubHome({ help_apps: ['table'] });
    return mountBase(component, { path: '/table/floor-plan', routes: ['/table/floor-plan'], app: 'table', locale: 'es' });
  };

  it('is the assistant’s sparkles and then the help’s «?», the last of the piece', async () => {
    const m = await onTables();
    expect(m.wrapper.findAll('ion-button').map((button) => button.attributes('data-testid'))).toEqual([
      'assistant-button',
      'help-button',
    ]);
  });

  it('listed in the shell’s «⋮», «Ayuda» is a row that opens the help once the menu has gone', async () => {
    const m = await onTables(InTheShellMenu);
    await m.wrapper.get('[data-testid="topbar-more"]').trigger('click');
    await flush();
    expect(inTheMenu('help-button')?.textContent?.trim()).toBe('Ayuda');

    inTheMenu('help-button')!.click();
    await flush();
    expect(helpOpen.value).toBe(false);
    await finishLeaving();
    expect(inTheMenu('help-button')).toBeNull();
    expect(helpOpen.value).toBe(true);
  });
});
