// Where a text may break is said once, in the common sheet of the library (`text.css`), which every screen of the Hub
// loads with the shell. Written screen by screen, a short label came out split («Miscellaneou» over «s») wherever its box
// was narrower than its longest word, and each screen was mended alone. This guard reads the styles of base and of each
// app, and only the files below may still say it themselves.
import { saysWhereToBreak } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const SAID_ONCE =
  'let the text inherit the common rule (with `min-width: 0` on its box in a flex or grid row), or give its element a class of the library’s text.css (`ep-text-words`, `ep-text-whole`, `ep-text-one-line`, `ep-text-two-lines`)';

const OUTSIDE_THE_SHELL = 'a public page dressed by Bootstrap, which does not load the shell’s sheets';
const FISCAL = 'a tax screen already validated, changed only on its own';

/** The files that still say it themselves, each for its reason. This list only shrinks. */
const OF_THEIR_OWN: Record<string, string> = {
  'apps/chat/frontend/public/chat-page.css': OUTSIDE_THE_SHELL,
  'apps/website/frontend/public/site.css': OUTSIDE_THE_SHELL,
  'apps/email_inbox/frontend/components/EmailBody.vue': 'the layout tables of an email written elsewhere give way by breaking a long link',
  'apps/invoice/frontend/components/InvoiceLinesTable.vue': 'the description gives way so the amounts of its row stay in sight',
  'apps/sale/frontend/components/document/ReceiptPaper.vue': 'the name gives way so the amounts stay inside an 80 mm paper',
  'apps/verifactu/frontend/components/RecentEventsPanel.vue': FISCAL,
  'apps/verifactu/frontend/pages/ConfigPage.vue': FISCAL,
  'apps/verifactu/frontend/pages/RecordDetailPage.vue': FISCAL,
  'apps/verifactu/frontend/pages/SettingsPage.vue': FISCAL,
};

describe('guardrail: where a text of the Hub may break is said once, in the library’s common sheet', () => {
  it('no screen says it itself, but the ones with a reason, and one that no longer does leaves the list', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), saysWhereToBreak, { kind: 'styles' })).flat();
    const fileOf = (at: string): string => at.replace(/:\d+$/, '');
    expect(found.filter((at) => !(fileOf(at) in OF_THEIR_OWN)), SAID_ONCE).toEqual([]);
    const files = new Set(found.map(fileOf));
    expect(Object.keys(OF_THEIR_OWN).filter((path) => !files.has(path))).toEqual([]);
  }, NO_CLOCK);
});
