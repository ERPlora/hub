// The chat page's light bundle takes the pure parts of @erplora/ui by their own files: the package's entries bring Ionic
// and the Hub's styles with them. They are the library's very own, never copies.
import * as components from '@erplora/ui/components';
import * as shell from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import * as parts from './ui-parts';

describe('the light parts of @erplora/ui', () => {
  it.each(['withNewest', 'withEarlier', 'withSent', 'attachmentKind'] as const)('%s is the components’ own', (name) => {
    expect(parts[name]).toBe(components[name]);
  });

  it.each(['Chime', 'createShellI18n', 'installTrustedTypesPolicy'] as const)('%s is the shell’s own', (name) => {
    expect(parts[name]).toBe(shell[name]);
  });

  it('the support chat’s words are its own catalogue, in English and Spanish', () => {
    expect(parts.SUPPORT_CHAT_WORDS.en.supportChat.send).toBe('Send');
    expect(parts.SUPPORT_CHAT_WORDS.es.supportChat.send).toBe('Enviar');
  });
});
