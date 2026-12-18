// @vitest-environment node
// What erplora.com's own test seed (whatsapp_hub_seed.py) leaves in `a`: the templates it keeps as Meta lists them.
// flow: WHATSAPP_INBOX-F27, WHATSAPP_INBOX-F28
import { describe, expect, it } from 'vitest';

import { SEED_TEMPLATES } from './whatsapp-seed';

describe('SEED_TEMPLATES', () => {
  it('names the seed’s templates, which the e2e’s cleanUp deletes after a run', () => {
    for (const name of Object.values(SEED_TEMPLATES)) expect(name).toMatch(/^e2e_seed_[a-z_]+$/);
  });

  it('has one of each verdict of Meta and one made in WhatsApp Manager the Hub cannot fill', () => {
    expect(Object.keys(SEED_TEMPLATES).sort()).toEqual(['approved', 'inReview', 'manager', 'rejected']);
    expect(new Set(Object.values(SEED_TEMPLATES)).size).toBe(4);
  });
});
