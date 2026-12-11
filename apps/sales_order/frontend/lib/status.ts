// The colour and the icon an order's state is painted with (SALES_ORDER-F08): pending delivery, invoiced, cancelled.
import type { StatusPillTone } from '@erplora/ui/components';

import type { OrderStatus } from '../operations';

const TONES: Record<OrderStatus, StatusPillTone> = { pending: 'warning', invoiced: 'success', cancelled: 'neutral' };
const ICONS: Record<OrderStatus, string> = {
  pending: 'ion:time-outline',
  invoiced: 'ion:checkmark-circle-outline',
  cancelled: 'ion:close-circle-outline',
};

export const statusTone = (status: OrderStatus): StatusPillTone => TONES[status];
export const statusIcon = (status: OrderStatus): string => ICONS[status];
