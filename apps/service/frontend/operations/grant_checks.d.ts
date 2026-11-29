// Types of apps/service/schemas/grant_checks.py for the SDK; what they follow, in ./fields.d.ts.
import type { ByIdIn } from './fields';

export interface VoidCheckOut {
  id: string;
  voidable: boolean;
  reason: '' | 'already_voided' | 'in_use';
  used: number;
}

export interface AdjustCheckOut {
  id: string;
  can_add_uses: boolean;
  can_extend: boolean;
  uses_left: number | null;
  expires_at: string | null;
  reason: '' | 'already_voided';
}

export interface RedeemCheckIn extends ByIdIn {
  service_id?: string | null;
  service?: string | null;
}

export interface RedeemCheckOut {
  id: string;
  redeemable: boolean;
  reason: '' | 'voided' | 'expired' | 'no_uses_left' | 'does_not_cover_service';
  remaining: number | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.grant.void_check': { input: ByIdIn; output: VoidCheckOut };
    'service.grant.adjust_check': { input: ByIdIn; output: AdjustCheckOut };
    'service.grant.redeem_check': { input: RedeemCheckIn; output: RedeemCheckOut };
  }
}
