import type { PageCall } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';

import { attachedContent, attachedName, withAttachments } from './assistant-attachments';

const pdf = (name: string, data: string) => ({ name, mime: 'application/pdf', data });
const FILES: PageCall['files'] = [pdf('a.pdf', 'QQ=='), { name: 'foto.png', mime: 'image/png', data: 'iVBO' }, pdf('b.pdf', 'Qg==')];

const content = (input: Record<string, unknown>, files = FILES) => withAttachments(input, files, attachedContent);

afterEach(() => void (document.documentElement.lang = ''));

describe('the attachments of the conversation in the input of a write', () => {
  it('are put by their number, from the first of the conversation, or by their name', () => {
    expect(content({ x: { $attachment: 1 }, y: { $attachment: 2 }, z: { $attachment: 'b.pdf' } })).toEqual({ x: 'QQ==', y: 'iVBO', z: 'Qg==' });
  });

  it('are put inside lists and objects, and the rest of the input stays as it is', () => {
    expect(content({ text: 'Hola', none: null, files: [{ name: 'a.pdf', data: { $attachment: 'a.pdf' } }] })).toEqual({
      text: 'Hola',
      none: null,
      files: [{ name: 'a.pdf', data: 'QQ==' }],
    });
  });

  it('are the last one attached of two with the same name', () => {
    const twice = [pdf('a.pdf', 'QQ=='), pdf('a.pdf', 'Qg==')];
    expect(content({ x: { $attachment: 'a.pdf' }, y: { $attachment: 1 } }, twice)).toEqual({ x: 'Qg==', y: 'QQ==' });
  });

  it('are said to the person by their name and exact size, never by their content', () => {
    document.documentElement.lang = 'es';
    const files = [pdf('a.pdf', 'A'.repeat(4 * 1024 * 1024)), pdf('b.txt', btoa('x'.repeat(31)))];
    expect(withAttachments({ x: { $attachment: 1 }, y: { $attachment: 2 } }, files, attachedName)).toEqual({ x: 'a.pdf (3 MB)', y: 'b.txt (31 B)' });
  });

  it.each([0, 4, 'c.pdf', null])('are refused when there is none like %j', (asked) => {
    expect(() => content({ x: { $attachment: asked } })).toThrow(`no attachment ${JSON.stringify(asked)} in this conversation`);
  });

  it('are refused when the tab no longer has them whole, after a reload', () => {
    expect(() => content({ x: { $attachment: 'a.pdf' } }, [])).toThrow('Ask the person to attach the file again');
  });
});
