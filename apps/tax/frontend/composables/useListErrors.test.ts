// How a tax list says a failure of its read: the app off or no permission replace the list with a notice; a filter
// the server refused is said under that filter and the rows stay; any other failure is the table's, with Retry.
import type { ApiError, LiveStatus } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { useListErrors } from './useListErrors';

const failure = (code: string, fields?: Record<string, string>): ApiError => ({ code, message: `msg ${code}`, fields }) as ApiError;

describe('useListErrors', () => {
  it('says nothing while the read is fine', () => {
    const { blocked, filterErrors, tableError } = useListErrors(ref(null), ref<LiveStatus>('live'), ref({ rows: [] }));
    expect([blocked.value, filterErrors.value, tableError.value]).toEqual([null, {}, undefined]);
  });

  it('replaces the list when the app is off or the person may not look', () => {
    const error = ref<ApiError | null>(failure('app_inactive'));
    const { blocked } = useListErrors(error, ref<LiveStatus>('error'), ref(undefined));
    expect(blocked.value).toBe('app_inactive');
    error.value = failure('permission_denied');
    expect(blocked.value).toBe('permission_denied');
  });

  it('says a refused filter under it, not over the table; any other failure is the table’s', () => {
    const error = ref<ApiError | null>(failure('validation_error', { region_code: 'Too long' }));
    const { filterErrors, tableError } = useListErrors(error, ref<LiveStatus>('error'), ref({ rows: [] }));
    expect(filterErrors.value).toEqual({ region_code: 'Too long' });
    expect(tableError.value).toBeUndefined();
    error.value = failure('tax.boom');
    expect(tableError.value).toBe('msg tax.boom');
  });

  it('a failure heard while the connection tries again is the table’s until the list answered, never over its rows', () => {
    const data = ref<unknown>(undefined);
    const { tableError } = useListErrors(ref(failure('unexpected_response')), ref<LiveStatus>('reconnecting'), data);
    expect(tableError.value).toBe('msg unexpected_response');
    data.value = { rows: [] };
    expect(tableError.value).toBeUndefined();
  });
});
