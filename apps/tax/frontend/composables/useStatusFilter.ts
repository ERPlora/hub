import { useAddressChoice } from '../../../../base/frontend/lib/address-choice';
import { STATUS_FILTERS } from '../operations/fields';

/** The Status of a list that keeps what is deactivated (Categories, Rules), kept in the address. */
export const useStatusFilter = () => useAddressChoice('status', STATUS_FILTERS);
