// Types of apps/staff/schemas/roles.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ByIdIn, PageIn } from './fields';

export interface RoleListIn extends PageIn {
  search?: string;
  is_active?: boolean;
  color?: string;
  member_count_min?: number;
  member_count_max?: number;
  sort?: string;
}

export interface RoleIn {
  name: string;
  description?: string;
  color?: string;
  order?: number;
}

export interface RolePatchIn {
  id: string;
  name?: string;
  description?: string;
  color?: string;
  order?: number;
  is_active?: boolean;
}

export interface RoleOut {
  id: string;
  name: string;
  description: string;
  color: string;
  order: number;
  is_active: boolean;
  member_count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.role.list': { input: RoleListIn; output: Page<RoleOut> };
    'staff.role.detail': { input: ByIdIn; output: RoleOut };
    'staff.role.create': { input: RoleIn; output: RoleOut };
    'staff.role.update': { input: RolePatchIn; output: RoleOut };
  }
}
