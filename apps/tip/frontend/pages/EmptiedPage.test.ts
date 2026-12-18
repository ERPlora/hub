// Tips: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountTip } from '../__tests__/mount-tip';
import TipsPage from './TipsPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Tips', () => {
  itStepsBackFromAnEmptiedPage({ mount: (path) => mountTip(TipsPage, { path }), path: '/tip/tips', list: 'tip.tip.list' });
});
