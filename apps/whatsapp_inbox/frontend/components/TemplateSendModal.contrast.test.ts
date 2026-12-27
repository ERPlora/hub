// The preview of a template (WHATSAPP_INBOX-F33) is the last thing read before a message that cannot be changed goes
// out: its words read on its box in every palette, light and dark. happy-dom applies no CSS, so the colours are read from
// the stylesheets.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import {
  colour,
  componentCss,
  contrast,
  declaration,
  mix,
  resolved,
  type Rgb,
  surfacesOf,
  themes,
  type Vars,
} from '../../../../packages/ui/src/components/__tests__/themeContrast';

const css = (name: string) => componentCss(fileURLToPath(new URL(name, import.meta.url)));
const modal = css('./TemplateSendModal.vue');
const background = declaration(modal, '.wa-template__preview', 'background') as string;

/** `value` painted over `surface`: a solid colour hides it, `rgba(var(--…-rgb, …), a)` lets it through. */
function over(value: string, surface: Rgb, scope: Vars): Rgb {
  const wash = /^rgba\((var\(.+\)), ([\d.]+)\)$/.exec(value);
  if (!wash) return colour(value, scope);
  return mix(resolved(wash[1], scope).split(',').map(Number) as Rgb, surface, Number(wash[2]));
}

describe('TemplateSendModal: the preview reads', () => {
  it('is on the light wash of the business’s own messages in the conversation', () => {
    expect(background).toBe(declaration(css('./ThreadView.vue'), '.wa-bubble--outbound', 'background'));
  });

  it.each(themes().map((theme) => [theme.name, theme] as const))('«Preview» and the message are ≥ 4.5:1 (%s)', (_, theme) => {
    // Neither has a colour of its own: they take the text's.
    const words = ['.wa-template__preview-label', '.wa-template__preview p'].map((part) => [part, declaration(modal, part, 'color') ?? 'var(--ion-text-color)']);
    for (const name of surfacesOf(theme)) {
      const box = over(background, colour(`var(${name})`, theme.scope), theme.scope);
      for (const [part, ink] of words) {
        expect.soft(contrast(colour(ink, theme.scope), box), `${part}, ${name}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
