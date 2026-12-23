// The Ionic buttons hand the `aria-*` of their element to the button they draw inside once, as they load, and follow
// only a few afterwards (`ion-button`: its name, `aria-checked` and `aria-pressed`; the back, menu and floating buttons:
// none, not even their name). A bound one changes and a screen reader keeps hearing the first value: the till's cart
// button said «Open cart» with two items in the check. This guard reads the templates of base and of every app: a bound
// `aria-*` that Ionic does not follow goes through `v-native-aria` of `@erplora/ui`.
import { describe, expect, it } from 'vitest';

import { staleIonicAria } from '@erplora/ui/testing';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';

describe('the aria-* bound on the Ionic buttons of base and of every app', () => {
  it('a template binds none that Ionic does not follow: it goes through v-native-aria', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), (text, file) =>
      file.endsWith('.vue') ? staleIonicAria(text).map(({ line }) => line) : [],
    );
    expect(found).toEqual({});
  });
});
