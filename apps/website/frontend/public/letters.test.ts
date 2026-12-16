// The public page's letters come from the page itself: apps/website/look.py writes each template's families as
// `--ws-display-font` and `--ws-text-font` in the page's <style>, and the business's other public pages get the same
// families from it. The stylesheet names no family of its own, so the two can never drift apart.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE_CSS = readFileSync(join(HERE, 'site.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of the rule whose selector list is exactly `selector`. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  const found = new RegExp(`(?:^|})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(SITE_CSS);
  return found?.[1] ?? '';
}

describe('the letters of the public page', () => {
  it('sets the text in the family the page names', () => {
    expect(rule('.ws-classic, .ws-modern, .ws-minimal, .ws-bold')).toMatch(
      /--bs-body-font-family:\s*var\(--ws-text-font\);/,
    );
  });

  it('sets every heading in the family the page names', () => {
    expect(rule('.ws-display')).toMatch(/font-family:\s*var\(--ws-display-font\);/);
  });

  it('names no family of its own', () => {
    const families = [...SITE_CSS.matchAll(/(?:font-family|--bs-body-font-family)\s*:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(families).toEqual(['var(--ws-text-font)', 'var(--ws-display-font)']);
    expect(SITE_CSS).not.toMatch(/--ws-(?:serif-display|serif-text|sans|condensed)\b/);
  });
});
