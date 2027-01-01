// «Publish online» in the menu builder (COMBO-F16): a switch that saves on the spot. On, it says the address of the
// menus' public page, which opens in another tab, with «Share and QR» beside it, which opens the window every QR of the
// Hub opens with the page's card, its link and its image (COMBO-F18), and, while the till does not offer the menu, that
// the page does not show it. A refusal puts the switch back and says why; without the right to
// manage menus it is seen and not moved.
import { describe, expect, it, vi } from 'vitest';

import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import { MENU_VIEW } from '../__tests__/menu-view';
import { EMPLOYEE, ionChecked, mountCombo, settle } from '../__tests__/mount-combo';
import type { ComboViewOut } from '../../../../frontend/generated/operation-types/combo';
import PublishSwitch from './PublishSwitch.vue';

// The way out of the Hub: in the installed app a `_blank` link opens nothing, so the page's address goes by
// `openExternalLink`, which hands it to the system browser there.
const openExternalLink = vi.hoisted(() => vi.fn((_url: string, event: Event) => event.preventDefault()));
vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), openExternalLink }));

type Toggle = HTMLElement & { checked?: boolean; disabled?: boolean };

const URL = MENU_VIEW.page_url;
const MENU: ComboViewOut = { ...MENU_VIEW, groups: [], sellable: true, blockers: [] };

async function setup(menu: Partial<ComboViewOut> = {}, options: Parameters<typeof mountCombo>[1] = {}) {
  const m = await mountCombo(PublishSwitch, { props: { menu: { ...MENU, ...menu } }, ...options });
  await settle();
  const toggle = () => m.inDoc('combo-publish-toggle') as Toggle;
  return { ...m, toggle };
}

describe('PublishSwitch', () => {
  it('a menu not published says nothing of the page', async () => {
    const s = await setup();
    expect(s.toggle().textContent?.trim()).toBe('Publish online');
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-url')).toBeNull();
  });

  it('not published and not on the till, it says nothing of the page either', async () => {
    const s = await setup({ is_published: false, sellable: false });
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-hidden')).toBeNull();
    expect(s.inDoc('combo-publish-url')).toBeNull();
  });

  it('publishes the menu the moment it is switched on', async () => {
    const s = await setup();
    s.answer(200, { ...MENU, is_published: true });
    await ionChecked(s.toggle(), true);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/combo/combos/publish', query: {}, body: { id: 'm1' } }]);
    expect(s.toggle().checked).toBe(true);
  });

  it('takes the menu off the page the moment it is switched off', async () => {
    const s = await setup({ is_published: true });
    s.answer(200, { ...MENU, is_published: false });
    await ionChecked(s.toggle(), false);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/combo/combos/unpublish', query: {}, body: { id: 'm1' } }]);
    expect(s.toggle().checked).toBe(false);
  });

  it('the switch follows a change that arrives from outside', async () => {
    // Another device or the assistant publishes it: the builder reads the menu live, nobody touches the switch.
    const s = await setup();
    await s.wrapper.setProps({ menu: { ...MENU, is_published: true } });
    await settle();
    expect(s.toggle().checked).toBe(true);
    expect((s.inDoc('combo-publish-url') as HTMLAnchorElement).textContent?.trim()).toBe(URL);
    await s.wrapper.setProps({ menu: { ...MENU, is_published: false } });
    await settle();
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-url')).toBeNull();
    expect(s.sent()).toEqual([]);
  });

  it('published, it says the page’s address, which opens in another tab', async () => {
    const s = await setup({ is_published: true });
    const link = s.inDoc('combo-publish-url') as HTMLAnchorElement;
    expect([link.textContent?.trim(), link.getAttribute('href'), link.target, link.rel]).toEqual([URL, URL, '_blank', 'noopener noreferrer']);
    expect(s.inDoc('combo-publish-hidden')).toBeNull();
  });

  it('opens the page’s address the way out of the Hub, which the installed app hands to the system browser', async () => {
    const s = await setup({ is_published: true });
    (s.inDoc('combo-publish-url') as HTMLAnchorElement).click();
    expect(openExternalLink).toHaveBeenCalledWith(URL, expect.any(MouseEvent));
  });

  it('published, «Share and QR» is its icon alone and opens the window of the page’s QR card, its link and its image', async () => {
    const s = await setup({ is_published: true });
    const share = s.inDoc('combo-share') as HTMLElement;
    expect([share.textContent?.trim(), share.getAttribute('aria-label'), share.getAttribute('title')]).toEqual([
      '',
      'Share and QR',
      'Share and QR',
    ]);
    const qrWindow = s.wrapper.findComponent(QrCardsWindow);
    expect(qrWindow.props('open')).toBe(false);
    share.click();
    await settle();
    expect(qrWindow.props()).toMatchObject({
      open: true,
      source: 'combo.qr.cards',
      params: undefined,
      title: "QR code of your menus' page",
      testid: 'combo-share',
    });
    expect(s.wrapper.findComponent(QrShareActions).props()).toEqual({
      url: URL,
      qr: { png: '/api/combo/qr?format=png', svg: '/api/combo/qr?format=svg' },
      testid: 'combo-share',
    });
  });

  it('a menu not published has nothing to share', async () => {
    const s = await setup();
    expect(s.inDoc('combo-share')).toBeNull();
  });

  it('whoever only reads the menus may share a published one too', async () => {
    const s = await setup({ is_published: true }, { session: EMPLOYEE });
    expect(s.inDoc('combo-share')).not.toBeNull();
  });

  it('published but not on the till, it says the page does not show it', async () => {
    const s = await setup({ is_published: true, sellable: false });
    expect(s.inDoc('combo-publish-hidden')?.textContent?.trim()).toBe('Not shown on the page while the till does not offer it.');
  });

  it('a refusal puts the switch back and says why', async () => {
    const s = await setup();
    const message = 'That menu does not exist in this business.';
    s.answer(404, { error: { code: 'not_found', message } });
    await ionChecked(s.toggle(), true);
    await settle();
    expect(s.toggle().checked).toBe(false);
    expect(s.inDoc('combo-publish-error')?.textContent).toContain(message);
  });

  it('whoever may not manage menus sees it and cannot move it', async () => {
    const s = await setup({ is_published: true }, { session: EMPLOYEE });
    expect(s.toggle().disabled).toBe(true);
    expect(s.toggle().checked).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ is_published: true, sellable: false }, { locale: 'es' });
    expect(s.toggle().textContent?.trim()).toBe('Publicar en internet');
    expect(s.inDoc('combo-publish-hidden')?.textContent?.trim()).toBe('No se ve en la página mientras no salga en el TPV.');
    expect(s.inDoc('combo-share')?.getAttribute('aria-label')).toBe('Compartir y QR');
  });
});
