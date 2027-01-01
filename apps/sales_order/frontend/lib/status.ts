// The colour and the icon an order's state is painted with (SALES_ORDER-F08): pending delivery, invoiced, cancelled.
import type { StatusPillTone } from '@erplora/ui/components';

import type { OrderRow } from '../../../../frontend/generated/operation-types/sales_order';

const TONES: Record<OrderRow['status'], StatusPillTone> = { pending: 'warning', invoiced: 'success', cancelled: 'neutral' };
const ICONS: Record<OrderRow['status'], string> = {
  pending: 'ion:time-outline',
  invoiced: 'ion:checkmark-circle-outline',
  cancelled: 'ion:close-circle-outline',
};

export const statusTone = (status: OrderRow['status']): StatusPillTone => TONES[status];
export const statusIcon = (status: OrderRow['status']): string => ICONS[status];
