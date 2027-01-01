// A walk of the windows that opens none measures nothing and would pass: the apps it says so of (text-fits-walked.ts).
import { describe, expect, it } from 'vitest';

import { appsWithoutWindows } from './text-fits-walked';

describe('appsWithoutWindows', () => {
  it('names an app whose lists were pressed and opened no window on any of its screens', () => {
    const walked = [
      { address: '/task/tasks', pressed: 4, windows: 0 },
      { address: '/task/projects', pressed: 2, windows: 0 },
      { address: '/customer/customers', pressed: 3, windows: 0 },
      { address: '/customer/fields', pressed: 3, windows: 2 },
    ];
    expect(appsWithoutWindows(walked)).toEqual(['task']);
  });

  it('leaves out an app with nothing to press: it has no list', () => {
    expect(appsWithoutWindows([{ address: '/reports/dashboard', pressed: 0, windows: 0 }])).toEqual([]);
  });
});
