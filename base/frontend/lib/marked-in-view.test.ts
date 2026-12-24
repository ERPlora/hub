import { afterEach, describe, expect, it, vi } from 'vitest';

import { bringMarkedIntoView } from './marked-in-view';

const scrolled = vi.fn();

afterEach(() => {
  scrolled.mockReset();
  document.body.innerHTML = '';
});

function form(html: string): HTMLElement {
  document.body.innerHTML = `<form>${html}</form>`;
  for (const el of document.querySelectorAll('[id]')) el.scrollIntoView = () => scrolled(el.id);
  return document.body.firstElementChild as HTMLElement;
}

describe('bringMarkedIntoView', () => {
  it('goes to the first thing marked, a field or a phrase, once it is painted', async () => {
    const root = form('<i id="ok"></i><i id="first"></i><p id="phrase" data-missing></p>');
    const done = bringMarkedIntoView(root);
    root.querySelector('#first')?.classList.add('ion-invalid');
    await done;
    expect(scrolled.mock.calls).toEqual([['first']]);
  });

  it('goes to a phrase written apart when no field is marked', async () => {
    await bringMarkedIntoView(form('<i id="ok"></i><p id="phrase" data-missing></p>'));
    expect(scrolled.mock.calls).toEqual([['phrase']]);
  });

  it('stays where it is with nothing marked, or with no form', async () => {
    await bringMarkedIntoView(form('<i id="ok"></i>'));
    await bringMarkedIntoView(null);
    expect(scrolled).not.toHaveBeenCalled();
  });
});
