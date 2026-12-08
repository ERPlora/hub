// How a tax list says a failure of its read: the app off or no permission replace the list with a notice; a filter
// the server refused is said under that filter and the rows stay; any other failure is the table's, with Retry.
import type { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { useListErrors } from './useListErrors';

const failure = (code: string, fields?: Record<string, string>): ApiError => ({ code, message: `msg ${code}`, fields }) as ApiError;

describe('useListErrors', () => {
  it('says nothing while the read is fine', () => {
    const { blocked, filterErrors, tableError } = useListErrors(ref(null), ref('live'));
    expect([blocked.value, filterErrors.value, tableError.value]).toEqual([null, {}, undefined]);
  });

  it('replaces the list when the app is off or the person may not look', () => {
    const error = ref<ApiError | null>(failure('app_inactive'));
    const { blocked } = useListErrors(error, ref('error'));
    expect(blocked.value).toBe('app_inactive');
    error.value = failure('permission_denied');
    expect(blocked.value).toBe('permission_denied');
  });

  it('says a refused filter under it, not over the table; any other failure is the table’s', () => {
    const error = ref<ApiError | null>(failure('validation_error', { region_code: 'Too long' }));
    const { filterErrors, tableError } = useListErrors(error, ref('error'));
    expect(filterErrors.value).toEqual({ region_code: 'Too long' });
    expect(tableError.value).toBeUndefined();
    error.value = failure('tax.boom');
    expect(tableError.value).toBe('msg tax.boom');
  });
});
