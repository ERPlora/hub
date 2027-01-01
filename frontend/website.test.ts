// The public website's bundle (`frontend/website.ts`, Vite's `website` input): what a hub's published site loads
// under `script-src 'self'` (apps/website). Bootstrap 5's stylesheet and the templates' own, Bootstrap's collapse (the
// top bar's menu on a phone) and modal (the chat's window), by their data attributes: the page has no inline script;
// the chat's frame loaded as its window opens, the catalog's refresh and the bar's height for the jumps under it;
// nothing from a CDN.
import { describe, expect, it, vi } from 'vitest';

const loaded = vi.hoisted(() => ({ bootstrap: false, site: false, hydrate: vi.fn(), mode: vi.fn(), chat: vi.fn(), bar: vi.fn() }));

vi.mock('bootstrap/dist/css/bootstrap.min.css', () => {
  loaded.bootstrap = true;
  return {};
});
vi.mock('../apps/website/frontend/public/site.css', () => {
  loaded.site = true;
  return {};
});
vi.mock('../apps/website/frontend/public/catalog', () => ({ hydrateCatalog: loaded.hydrate }));
vi.mock('../apps/website/frontend/public/mode', () => ({ followColourMode: loaded.mode }));
vi.mock('../apps/website/frontend/public/chat', () => ({ readyChatWindow: loaded.chat }));
vi.mock('../apps/website/frontend/public/bar', () => ({ followBarHeight: loaded.bar }));

describe('frontend/website.ts', () => {
  it("brings Bootstrap 5's stylesheet and the templates' own, from the build", async () => {
    await import('./website');
    expect(loaded.bootstrap).toBe(true);
    expect(loaded.site).toBe(true);
  });

  it('follows the device’s light or dark for a page in «Auto», once the page runs it', async () => {
    await import('./website');
    expect(loaded.mode).toHaveBeenCalledTimes(1);
  });

  it('refreshes the catalog once the page runs it', async () => {
    await import('./website');
    expect(loaded.hydrate).toHaveBeenCalledTimes(1);
  });

  it('follows the top bar’s height, for a jump to a category or a section to land under it, once the page runs it', async () => {
    await import('./website');
    expect(loaded.bar).toHaveBeenCalledTimes(1);
  });

  it('readies the chat’s window to load its page as it opens, once the page runs it', async () => {
    await import('./website');
    expect(loaded.chat).toHaveBeenCalledTimes(1);
  });

  it('opens and closes the chat’s window with Bootstrap’s modal, by its data attributes', async () => {
    document.body.innerHTML = `
      <button type="button" data-bs-toggle="modal" data-bs-target="#ws-chat-window" data-ep-chat></button>
      <div class="modal" id="ws-chat-window" tabindex="-1" aria-hidden="true" data-ep-chat-window>
        <div class="modal-dialog"><div class="modal-content">
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div></div>
      </div>`;
    await import('./website');
    const dialog = document.getElementById('ws-chat-window') as HTMLElement;
    (document.querySelector('[data-ep-chat]') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(dialog.classList.contains('show')).toBe(true));
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    (document.querySelector('.btn-close') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(dialog.classList.contains('show')).toBe(false));
    await vi.waitFor(() => expect(document.body.classList.contains('modal-open')).toBe(false));
  });

  it('opens and closes the top bar’s menu with Bootstrap’s collapse, by its data attributes', async () => {
    document.body.innerHTML = `
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#ws-nav"
              aria-controls="ws-nav" aria-expanded="false"></button>
      <div class="collapse navbar-collapse" id="ws-nav"><a class="nav-link" href="#about">About</a></div>`;
    await import('./website');
    const toggler = document.querySelector('.navbar-toggler') as HTMLButtonElement;
    toggler.click();
    expect(toggler.getAttribute('aria-expanded')).toBe('true');
    await vi.waitFor(() => expect(document.getElementById('ws-nav')?.classList.contains('show')).toBe(true));
    toggler.click();
    expect(toggler.getAttribute('aria-expanded')).toBe('false');
    // The menu folds once its transition ends (Bootstrap's own timer): the test waits for it, so no timer of the
    // collapse outlives the test's document.
    const menu = document.getElementById('ws-nav') as HTMLElement;
    await vi.waitFor(() => expect(menu.classList.contains('collapsing')).toBe(false));
    expect(menu.classList.contains('show')).toBe(false);
  });
});
