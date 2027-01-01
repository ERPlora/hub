import type { DataTableFilterField } from '@erplora/ui/components';
import { computed } from 'vue';

import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { useT } from '../../../../base/frontend/lib/translate';
import type { RuleListIn } from '../../../../frontend/generated/operation-types/tax';

export type StatusFilter = NonNullable<RuleListIn['status']>;
/** What a list that keeps the deactivated ones shows: the active ones to begin with. */
export const STATUS_FILTERS: readonly StatusFilter[] = ['active', 'inactive', 'all'];

/** The Status of a list that keeps what is deactivated (Categories, Rules), kept in the address. */
export const useStatusFilter = () => useAddressChoice('status', STATUS_FILTERS);

/** That Status as its table takes a filter set outside it: what a download and a report call it. */
export function useStatusScreenFilter() {
  const t = useT();
  const options = () => STATUS_FILTERS.map((value) => ({ value, label: t(`tax.status.${value}`) }));
  return computed<DataTableFilterField[]>(() => [{ key: 'status', type: 'select', label: t('tax.status.name'), options: options() }]);
}
