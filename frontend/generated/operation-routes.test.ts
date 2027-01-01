// operations.json is written by `manage.py export_operation_routes` from the API's OpenAPI, and a pytest fails while the
// committed file differs from it; the routes themselves are pinned by each app's API tests.
import { describe, expect, it } from 'vitest';

import { OPERATION_ROUTES } from './operation-routes';
import operations from './operations.json';

describe('OPERATION_ROUTES', () => {
  it('hands the SDK every route of operations.json, by the name of its operation', () => {
    expect(Object.keys(OPERATION_ROUTES).length).toBeGreaterThan(0);
    expect(OPERATION_ROUTES).toEqual(operations);
  });
});
