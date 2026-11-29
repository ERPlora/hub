// Types of apps/service/schemas/assignments.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ByIdIn, DeletedOut, PageIn } from './fields';

export interface AssignmentListIn extends PageIn {
  service_id?: string;
  service?: string;
  member_id?: string;
  member?: string;
}

export interface EligibleIn extends PageIn {
  service_id?: string;
  service?: string;
}

export interface AssignIn {
  service_id?: string | null;
  service?: string | null;
  member_id?: string | null;
  member?: string | null;
  custom_duration?: number | null;
  custom_price?: number | null;
  is_primary?: boolean;
}

/** Only the fields sent change; `null` brings back the service's duration or price. */
export interface AssignmentPatchIn extends ByIdIn {
  custom_duration?: number | null;
  custom_price?: number | null;
  is_primary?: boolean;
  is_active?: boolean;
}

export interface AssignmentOut {
  id: string;
  service_id: string;
  service_name: string;
  member_id: string;
  member_name: string;
  custom_duration: number | null;
  custom_price: number | null;
  is_primary: boolean;
  is_active: boolean;
  duration: number;
  price: number;
}

/** How the assistant's card names it (hub#676): the service and the professional. */
export interface AssignmentDetailOut extends AssignmentOut {
  label: string;
}

export interface EligibleOut {
  member_id: string;
  full_name: string;
  color: string;
  booking_buffer: number;
  custom_duration: number | null;
  custom_price: number | null;
  is_primary: boolean;
  duration: number;
  price: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.assignment.list': { input: AssignmentListIn; output: Page<AssignmentOut> };
    'service.assignment.get': { input: ByIdIn; output: AssignmentDetailOut };
    'service.assignment.eligible': { input: EligibleIn; output: Page<EligibleOut> };
    'service.assignment.assign': { input: AssignIn; output: AssignmentOut };
    'service.assignment.update': { input: AssignmentPatchIn; output: AssignmentOut };
    'service.assignment.remove': { input: ByIdIn; output: DeletedOut };
  }
}
