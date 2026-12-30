import { type Assistant, type ChatMessage, installAssistant } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { attachedContent, attachedName, withAttachments } from './assistant-attachments';

const said = (content: ChatMessage['content'], role: ChatMessage['role'] = 'user'): ChatMessage => ({ role, content });
const pdf = (filename: string, data: string) => ({ type: 'input_file' as const, filename, mime_type: 'application/pdf', data });
const PHOTO = { type: 'image_url' as const, image_url: { url: 'data:image/png;base64,iVBO' }, filename: 'foto.png' };

const talked = (...conversation: ChatMessage[]) => installAssistant({ state: { thread: { conversation } } } as unknown as Assistant);
const content = (input: Record<string, unknown>) => withAttachments(input, attachedContent);

beforeEach(() => talked(said('hola'), said([{ type: 'text', text: 'mira' }, pdf('a.pdf', 'QQ==')]), said('vale', 'assistant'), said([PHOTO, pdf('b.pdf', 'Qg==')])));
afterEach(() => {
  installAssistant(undefined);
  document.documentElement.lang = '';
});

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
    talked(said([pdf('a.pdf', 'QQ==')]), said([pdf('a.pdf', 'Qg==')]));
    expect(content({ x: { $attachment: 'a.pdf' }, y: { $attachment: 1 } })).toEqual({ x: 'Qg==', y: 'QQ==' });
  });

  it('are said to the person by their name and size', () => {
    document.documentElement.lang = 'es';
    talked(said([pdf('a.pdf', 'A'.repeat(4 * 1024 * 1024))]));
    expect(withAttachments({ x: { $attachment: 1 } }, attachedName)).toEqual({ x: 'a.pdf (3 MB)' });
  });

  it.each([0, 4, 'c.pdf', null])('are refused when there is none like %j', (asked) => {
    expect(() => content({ x: { $attachment: asked } })).toThrow(`no attachment ${JSON.stringify(asked)} in this conversation`);
  });
});
