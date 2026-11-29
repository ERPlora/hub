// Types of apps/cash_register/schemas/registers.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

export interface RegisterListIn extends PageIn {
  search?: string;
  is_active?: boolean;
}

export interface RegisterOut {
  id: string;
  name: string;
  is_active: boolean;
}

export interface RegisterGetIn {
  register_id: string;
}

export interface RegisterIn {
  name: string;
}

export interface RegisterUpdateIn {
  register_id?: string;
  register_name?: string;
  name?: string;
  is_active?: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.register.list': { input: RegisterListIn; output: Page<RegisterOut> };
    'cash_register.register.get': { input: RegisterGetIn; output: RegisterOut };
    'cash_register.register.create': { input: RegisterIn; output: RegisterOut };
    'cash_register.register.update': { input: RegisterUpdateIn; output: RegisterOut };
  }
}
