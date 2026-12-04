// An email's formatting as the thread draws it: the server already sanitized it, and it becomes a tree of elements read
// without the browser's parser (a Trusted Types sink), never HTML painted. What is kept is what an email's formatting
// needs; a link only to the web or to an email; no image (the server already left out every image from outside, and
// the email's own images stay in the mailbox until opened as attachments).
import { describe, expect, it } from 'vitest';

import { mailNodes } from './mailHtml';

describe('mailNodes', () => {
  it('keeps the blocks and the text formatting of an email, with their style', async () => {
    const nodes = await mailNodes('<div style="color: #333">Hola, <b>Marta</b>:</div><p>Gracias</p>');
    expect(nodes).toEqual([
      { tag: 'div', attrs: { style: 'color: #333' }, children: ['Hola, ', { tag: 'b', attrs: {}, children: ['Marta'] }, ':'] },
      { tag: 'p', attrs: {}, children: ['Gracias'] },
    ]);
  });

  it('keeps the tables of a formatted email, with the spans of their cells', async () => {
    const nodes = await mailNodes('<table><tbody><tr><td colspan="2" onclick="x()">Total</td></tr></tbody></table>');
    expect(nodes).toEqual([
      {
        tag: 'table',
        attrs: {},
        children: [{ tag: 'tbody', attrs: {}, children: [{ tag: 'tr', attrs: {}, children: [{ tag: 'td', attrs: { colspan: '2' }, children: ['Total'] }] }] }],
      },
    ]);
  });

  it('keeps a link to the web or to an email, and only the words of any other', async () => {
    const nodes = await mailNodes('<a href="https://salon.example/cita">cita</a> <a href="mailto:ana@x.example">Ana</a> <a href="javascript:alert(1)">mal</a>');
    expect(nodes).toEqual([
      { tag: 'a', attrs: { href: 'https://salon.example/cita' }, children: ['cita'] },
      ' ',
      { tag: 'a', attrs: { href: 'mailto:ana@x.example' }, children: ['Ana'] },
      ' ',
      'mal',
    ]);
  });

  it('leaves out every image, every script and every style sheet, and keeps the text of an unknown element', async () => {
    const nodes = await mailNodes('<img src="cid:logo"><script>x()</script><style>p{}</style><custom-tag>hola</custom-tag>');
    expect(nodes).toEqual(['hola']);
  });

  it('writes the old tags of formatting as their current ones', async () => {
    const nodes = await mailNodes('<center>A</center><font color="red">B</font><strike>C</strike>');
    expect(nodes).toEqual([
      { tag: 'div', attrs: {}, children: ['A'] },
      { tag: 'span', attrs: {}, children: ['B'] },
      { tag: 's', attrs: {}, children: ['C'] },
    ]);
  });

  it('decodes the entities of the text', async () => {
    expect(await mailNodes('Caf&eacute; &amp; t&#233;')).toEqual(['Café & té']);
  });
});
