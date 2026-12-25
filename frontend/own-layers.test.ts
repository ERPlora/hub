// @vitest-environment node
// Guardrail of the Back over what a screen opens on top (hub#4096): an Ionic window closes by itself, and a layer the
// screen draws itself has to say how it closes, with `useSystemBack`, or the Back leaves the screen with it open.
import { describe, expect, it } from 'vitest';

import { CLOSED_BY, hubAndLibrarySources, layersBackLeavesOpen, layersBackLeavesOpenInTheHub } from './__tests__/own-layers';

const PANEL = '<template><div class="panel" :data-open="a > b" role="dialog" /></template>';

/** Part of the page, not over it: Back leaves the page, as from any other question written in it. */
const IN_THE_PAGE = ['apps/chat/frontend/public/ChatEmails.vue'];

describe('the Back closes every layer a screen draws itself (hub#4096)', () => {
  it('no component of the hub leaves one out', () => {
    expect(layersBackLeavesOpenInTheHub()).toEqual(IN_THE_PAGE);
  });

  it('finds one nobody closes', () => {
    expect(layersBackLeavesOpen({ 'a/Panel.vue': PANEL, 'a/Page.vue': "import Panel from './Panel.vue'" })).toEqual(['a/Panel.vue']);
  });

  it('one that closes itself, or that the component mounting it closes, is fine', () => {
    expect(layersBackLeavesOpen({ 'a/Panel.vue': `useSystemBack(() => true, close);${PANEL}` })).toEqual([]);
    expect(layersBackLeavesOpen({ 'a/Panel.vue': PANEL, 'a/Page.vue': "import Panel from './Panel.vue'; useSystemBack(open, close)" })).toEqual([]);
  });

  it('one closed only by the installed app\'s Back, not the browser\'s, is left open', () => {
    const appOnly = 'useSystemBack(open, close, { browser: false })';
    expect(layersBackLeavesOpen({ 'a/Panel.vue': `${appOnly};${PANEL}` })).toEqual(['a/Panel.vue']);
    expect(layersBackLeavesOpen({ 'a/Panel.vue': `useSystemBack(open, close, {browser:false});${PANEL}` })).toEqual(['a/Panel.vue']);
    expect(layersBackLeavesOpen({ 'a/Panel.vue': PANEL, 'a/Page.vue': `import Panel from './Panel.vue'; ${appOnly}` })).toEqual(['a/Panel.vue']);
  });

  it('one of the library is closed by the file said to close it, and only while that file does', () => {
    const closedBy = { 'ui/Panel.vue': 'base/Back.vue' };
    expect(layersBackLeavesOpen({ 'ui/Panel.vue': PANEL, 'base/Back.vue': 'useSystemBack(open, close)' }, closedBy)).toEqual([]);
    expect(layersBackLeavesOpen({ 'ui/Panel.vue': PANEL, 'base/Back.vue': 'useSystemBack(open, close, { browser: false })' }, closedBy)).toEqual(['ui/Panel.vue']);
    expect(layersBackLeavesOpen({ 'ui/Panel.vue': PANEL, 'base/Back.vue': '' }, closedBy)).toEqual(['ui/Panel.vue']);
  });

  it('looks at the library\'s own layers too', () => {
    const sources = Object.keys(hubAndLibrarySources());
    for (const [layer, closer] of Object.entries(CLOSED_BY)) expect(sources).toEqual(expect.arrayContaining([layer, closer]));
  });

  it('an Ionic window is not one of its own', () => {
    expect(layersBackLeavesOpen({ 'a/Ask.vue': '<FormModal size="sm" role="alertdialog" />', 'a/Menu.vue': '<ion-popover role="dialog" />' })).toEqual([]);
  });
});
