// FileDropOverlay: what a page shows over all of it while files are dragged over it, never by colour alone.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import FileDropOverlay from './FileDropOverlay.vue';

function ionPage(): HTMLElement {
  const zone = document.createElement('div');
  zone.className = 'ion-page';
  document.body.append(zone);
  return zone;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('FileDropOverlay', () => {
  it('lies over the whole page, with an icon and what to do', () => {
    const zone = ionPage();
    const wrapper = mount(FileDropOverlay, {
      props: { zone, heading: 'Drop your invoices here', hint: 'PDF or images', testid: 'expense-drop-zone' },
      global: { stubs: { HubIcon: true } },
    });
    const overlay = zone.querySelector<HTMLElement>('[data-testid="expense-drop-zone"]');
    expect(overlay?.parentElement).toBe(zone);
    expect(overlay?.querySelector('hub-icon-stub')?.getAttribute('name')).toBe('ion:cloud-upload-outline');
    expect(overlay?.querySelector('strong')?.textContent).toBe('Drop your invoices here');
    expect(overlay?.querySelector('span')?.textContent).toBe('PDF or images');
    wrapper.unmount();
    expect(zone.children).toHaveLength(0);
  });

  it('says only what to do when there is nothing more to add', () => {
    const zone = ionPage();
    mount(FileDropOverlay, { props: { zone, heading: 'Drop the files to upload them here' }, global: { stubs: { HubIcon: true } } });
    expect(zone.querySelector('strong')?.textContent).toBe('Drop the files to upload them here');
    expect(zone.querySelector('span')).toBeNull();
  });

  it('shows nothing before the page is there', () => {
    const wrapper = mount(FileDropOverlay, { props: { zone: null, heading: 'Drop' }, global: { stubs: { HubIcon: true } } });
    expect(wrapper.html()).not.toContain('Drop');
  });
});
