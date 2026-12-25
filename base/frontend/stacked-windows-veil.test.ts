// A window opened over another one takes the backdrop the shell's rule gives it, `var(--ion-backdrop-opacity, 0.4)`
// (`shell/theme/stacked-modals.css` of `@erplora/ui`), the token Ionic's lone window reads too. A window of base or of an
// app that picks its own backdrop sets that token on its `ion-modal` and keeps it alone and over another window; a number
// put straight in `--backdrop-opacity` holds only alone, where no heavier rule speaks.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';

const OWN_BACKDROP = /--backdrop-opacity\s*:\s*[\d.]/;

describe('the backdrop a window of base or of an app picks for itself', () => {
  it('is said with --ion-backdrop-opacity, so it holds over another window too', async () => {
    const found = await findingsByApp(
      hubFrontends({ ui: false }),
      (text) => text.split('\n').flatMap((line, index) => (OWN_BACKDROP.test(line) ? [index + 1] : [])),
      { kind: 'styles' },
    );
    expect(found).toEqual({});
  });
});
