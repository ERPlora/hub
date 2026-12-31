// A refused save of the editor: each reason sits under its field and goes as soon as that field is corrected, the notice
// above with it; what was typed stays. A colour written wrong is never saved, so it holds the screen at once.
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeaving, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { itKeepsWhatIsTypedWhileSaving } from '../../../../base/frontend/__tests__/typed-while-saving';
import { ionValue, mountWebsite, settle } from '../__tests__/mount-website';
import { SITE } from '../__tests__/site';
import WebsitePage from './WebsitePage.vue';

const MAP = 'Enter a link that starts with https://.';
const TAGLINE = 'Too long.';
const WHATSAPP = "This is not a valid number of the business's country: check the digits or write it with its country code (+44…).";
const BY_TWO_FIELDS = { code: 'invalid_payload', message: 'Invalid payload', fields: { 'content.location.map_url': MAP, 'content.hero.tagline': TAGLINE } };

async function setup(refusal: object = BY_TWO_FIELDS) {
  const m = await mountWebsite(WebsitePage, { api: () => Response.json({ error: refusal }, { status: 422 }) });
  const call = await m.live();
  await m.result(call, 'website.site.get', SITE, 1);
  const field = (id: string) => m.wrapper.get(`[data-testid="website-field-${id}"]`).element as HTMLElement & { errorText?: string };
  return { ...m, call, field };
}

describe('WebsitePage: a refused save', () => {
  it('takes a reason away as soon as its field is corrected; the other keeps its own until it is corrected too', async () => {
    const s = await setup();
    await ionValue(s.field('location-map_url'), 'http://x', 'ionInput');
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    expect([s.field('location-map_url').errorText, s.field('hero-tagline').errorText]).toEqual([MAP, TAGLINE]);

    s.field('location-map_url').dispatchEvent(new Event('input', { bubbles: true }));
    await ionValue(s.field('location-map_url'), 'https://maps.example/x', 'ionInput');
    expect([s.field('location-map_url').errorText || '', s.field('hero-tagline').errorText]).toEqual(['', TAGLINE]);
    expect(s.wrapper.find('[data-testid="website-save-error"]').exists()).toBe(false);
  });

  it('brings the first refused field into view when «Save» is pressed, not when the draft saves itself', async () => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const s = await setup();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
    await ionValue(s.field('hero-tagline'), 'x'.repeat(200), 'ionInput');
    await vi.advanceTimersByTimeAsync(2100);
    vi.useRealTimers();
    await settle();
    expect(s.field('hero-tagline').errorText).toBe(TAGLINE);
    expect(seen).not.toHaveBeenCalled();
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    expect(seen, 'the folded section of the other field unfolds first').not.toHaveBeenCalled();
    s.wrapper.get('[data-testid="website-section-location"]').element.classList.add('accordion-expanded');
    await vi.waitFor(() => expect(seen.mock.contexts).toEqual([s.field('hero-tagline')]), { timeout: 3000 });
    seen.mockRestore();
  });

  it('says the reason of its one refused field only under it, and «Save» goes to that field, not to the notice on top', async () => {
    const seen = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const s = await setup({ code: 'invalid_payload', message: WHATSAPP, fields: { 'content.contact.whatsapp': WHATSAPP } });
    await ionValue(s.field('contact-whatsapp'), '1234 5678', 'ionInput');
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    s.wrapper.get('[data-testid="website-section-contact"]').element.classList.add('accordion-expanded');
    await vi.waitFor(() => expect(seen.mock.contexts).toEqual([s.field('contact-whatsapp')]), { timeout: 3000 });
    expect(s.field('contact-whatsapp').errorText).toBe(WHATSAPP);
    expect(s.wrapper.find('[data-testid="website-save-error"]').exists(), 'the notice on top would only say it twice').toBe(false);
    seen.mockRestore();
  });

  it('holds its screen only with a change the server refused: one not sent yet saves itself, also on leaving', async () => {
    const s = await setup();
    const holds = () => unsavedOn(s.wrapper.findComponent(AppPage).element);
    expect(holds()).toBe(false);
    await ionValue(s.field('location-map_url'), 'http://x', 'ionInput');
    expect(holds()).toBe(false);
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    expect(holds()).toBe(true);
  });

  it.each(['primary', 'accent'])('the %s colour written wrong is a change not saved that holds the screen at once', async (key) => {
    const s = await setup();
    const holds = () => unsavedOn(s.wrapper.findComponent(AppPage).element);
    const state = () => s.wrapper.get('[data-testid="website-save-state"]').text();
    const colour = s.wrapper.get(`[data-testid="website-colour-${key}"]`).element as HTMLElement & { value?: string };
    const saved = colour.value;
    await ionValue(colour, '#12zz', 'ionInput');
    expect([state(), holds()]).toEqual(['Unsaved changes', true]);
    await ionValue(colour, '#12aa34', 'ionInput');
    expect([state(), holds()]).toEqual(['Unsaved changes', false]);

    // Refused, and then written back as it was saved: nothing is left to hold.
    await ionValue(colour, '#12zz', 'ionInput');
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    await ionValue(colour, saved, 'ionInput');
    expect([state(), holds()]).toEqual(['All changes saved', false]);
  });

  // Anything else typed saves itself: a colour written wrong is what stays unsaved.
  itKeepsWhatIsTypedWhileSaving(async () => {
    const s = await setup();
    const colour = () => s.wrapper.get('[data-testid="website-colour-primary"]').element as HTMLElement & { value?: string };
    await ionValue(s.field('hero-tagline'), 'Since 1999', 'ionInput');
    return {
      ...s,
      answer: {},
      save: () => s.wrapper.get('[data-testid="website-save"]').trigger('click'),
      type: () => ionValue(colour(), '#12zz', 'ionInput'),
      live: () => s.result(s.call, 'website.site.get', { ...SITE, content: { ...SITE.content, hero: { ...SITE.content.hero, tagline: 'Since 1999' } } }, 2),
      shown: () => [colour().value, (s.field('hero-tagline') as HTMLElement & { value?: string }).value],
      typed: ['#12zz', 'Since 1999'],
    };
  });

  itReleasesOnLeave(async () => {
    const s = await setup();
    const colour = s.wrapper.get('[data-testid="website-colour-primary"]').element as HTMLElement & { value?: string };
    return { ...s, change: () => ionValue(colour, '#12zz', 'ionInput'), shown: () => colour.value };
  }, 'a colour written wrong and discarded on the way out is gone when the page is opened again');

  itReleasesOnLeave(async () => {
    const s = await setup();
    const change = async () => {
      await ionValue(s.field('location-map_url'), 'http://x', 'ionInput');
      await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    };
    const shown = () => [(s.field('location-map_url') as HTMLElement & { value?: string }).value, s.wrapper.find('[data-testid="website-save-error"]').exists()];
    return { ...s, change, shown };
  }, 'a refused change discarded on the way out is gone when the page is opened again');

  it('a refused change is not sent again as the page is left: leaving asked, and it was discarded', async () => {
    const s = await setup();
    await ionValue(s.field('location-map_url'), 'http://x', 'ionInput');
    await s.wrapper.get('[data-testid="website-save"]').trigger('click');
    await settle();
    const saves = s.sent().length;
    await s.router.push('/tax/settings');
    pageLeaving(s.wrapper);
    await settle();
    expect(s.sent()).toHaveLength(saves);
  });

  it('a change on its way as the page is left is kept: opened again, the page shows it saved', async () => {
    const m = await mountWebsite(WebsitePage);
    const call = await m.live();
    await m.result(call, 'website.site.get', SITE, 1);
    const held: ((response: Response) => void)[] = [];
    m.net.onApi(() => new Promise<Response>((resolve) => void held.push(resolve)));
    const tagline = m.wrapper.get('[data-testid="website-field-hero-tagline"]').element as HTMLElement & { value?: string };
    await ionValue(tagline, 'Since 1999', 'ionInput');
    await m.router.push('/tax/settings');
    pageLeaving(m.wrapper);
    await settle();
    pageLeft(m.wrapper);
    expect(held, 'saved on the way out').toHaveLength(1);
    held[0](Response.json({}));
    await settle();
    await m.router.push('/website');
    pageEnters(m.wrapper);
    await settle();
    const state = m.wrapper.get('[data-testid="website-save-state"]').text();
    expect([tagline.value, state, unsavedOn(m.wrapper.findComponent(AppPage).element)]).toEqual(['Since 1999', 'All changes saved', false]);
  });
});
