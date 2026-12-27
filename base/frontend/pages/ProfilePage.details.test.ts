// My profile › «Account details»: a name or a contact email changed and discarded on the way out is gone when My profile
// is opened again.
import { afterEach, describe } from 'vitest';

import { itReleasesOnLeave } from '../__tests__/page-view';
import { profile } from '../__tests__/profile-page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ProfilePage — account details discarded on the way out', () => {
  itReleasesOnLeave(async () => {
    const m = await profile();
    const value = (testid: string) => (m.wrapper.get(`[data-testid="${testid}"]`).element as HTMLInputElement).value;
    return {
      ...m,
      change: async () => {
        await m.type('profile-first-name', 'Ana María');
        await m.type('profile-email', 'ana.maria@bar.example');
      },
      shown: () => [value('profile-first-name'), value('profile-last-name'), value('profile-email')],
    };
  }, 'a name and a contact email changed and discarded on the way out are as saved when My profile is opened again');
});
