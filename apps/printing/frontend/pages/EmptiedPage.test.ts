// Printing → Jobs: a page of the list emptied elsewhere steps back.
import { afterEach, describe } from 'vitest';

import { mountPrinting } from '../__tests__/mount-printing';
import JobsPage from './JobsPage.vue';
import { itStepsBackFromAnEmptiedPage } from '../../../../frontend/testing/emptied-page';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Jobs', () => {
  itStepsBackFromAnEmptiedPage({ mount: (path) => mountPrinting(JobsPage, { path }), path: '/printing/jobs', list: 'printing.job.list' });
});
