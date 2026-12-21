// Why Meta rejected a template, in the reader's language (WHATSAPP_INBOX-F27).
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { rejectedText } from './verdict';

type Catalogue = typeof en;

/** `t` over one language's catalogue, with its named values put in. */
const saying = (catalogue: Catalogue) => (key: string, named: Record<string, unknown> = {}) => {
  const found = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], catalogue);
  return String(found).replace(/\{(\w+)\}/g, (_, name: string) => String(named[name]));
};

describe('rejectedText', () => {
  it.each([
    ['INVALID_FORMAT', "Meta's reason: its format is not valid", 'Motivo de Meta: su formato no es válido'],
    ['INCORRECT_CATEGORY', "Meta's reason: its content does not match its category", 'Motivo de Meta: su contenido no corresponde a su categoría'],
    ['TAG_CONTENT_MISMATCH', "Meta's reason: its content does not match its category", 'Motivo de Meta: su contenido no corresponde a su categoría'],
    ['ABUSIVE_CONTENT', "Meta's reason: its content breaks WhatsApp's policies", 'Motivo de Meta: su contenido incumple las políticas de WhatsApp'],
    ['PROMOTIONAL', "Meta's reason: its content breaks WhatsApp's policies", 'Motivo de Meta: su contenido incumple las políticas de WhatsApp'],
    ['SCAM', "Meta's reason: its content breaks WhatsApp's policies", 'Motivo de Meta: su contenido incumple las políticas de WhatsApp'],
  ])('says %s in the reader’s language', (reason, english, spanish) => {
    expect(rejectedText(reason, saying(en))).toBe(english);
    expect(rejectedText(reason, saying(es as Catalogue))).toBe(spanish);
  });

  it('sends to WhatsApp Manager for a reason it does not know, without its code', () => {
    expect(rejectedText('BRAND_NEW', saying(en))).toBe("Meta's reason: see it in WhatsApp Manager");
    expect(rejectedText('BRAND_NEW', saying(es as Catalogue))).toBe('Motivo de Meta: consúltalo en WhatsApp Manager');
  });
});
