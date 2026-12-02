// The check a management screen's test runs: a screen opens on its content, and what explains it lives in
// its «?» help, so no paragraph is painted beside the heading or the list it opens on.
import { describe, expect, it } from 'vitest';

import { paragraphsBeside } from './screen-intro';

function box(html: string): Element {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

describe('paragraphsBeside', () => {
  it('none when the heading is followed straight by its content', () => {
    const heading = box('<h2 id="h">Courses</h2><ul><li>Starter</li></ul>').querySelector('#h')!;
    expect(paragraphsBeside(heading)).toEqual([]);
  });

  it('a paragraph after the element, as an explanation under a heading', () => {
    const heading = box('<h2 id="h">Routing</h2><p> Where each product goes. </p><table></table>').querySelector('#h')!;
    expect(paragraphsBeside(heading)).toEqual(['Where each product goes.']);
  });

  it('a paragraph before the element, as an intro on top of a list', () => {
    const list = box('<p>The notes the till offers.</p><div id="list"></div>').querySelector('#list')!;
    expect(paragraphsBeside(list)).toEqual(['The notes the till offers.']);
  });

  it('never counts the element itself, nor paragraphs inside its siblings, such as a notice or a table', () => {
    const element = box('<p id="p">Itself</p><div class="notice"><p>Could not load.</p></div>').querySelector('#p')!;
    expect(paragraphsBeside(element)).toEqual([]);
  });

  it('none for an element without a box', () => {
    expect(paragraphsBeside(document.createElement('section'))).toEqual([]);
  });
});
