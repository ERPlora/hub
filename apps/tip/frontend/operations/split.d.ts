// Types of apps/tip/schemas/split.py for the SDK. Money is whole cents.

export interface DeclarationIn {
  amount: number;
}

export interface DeclarationOut {
  id: string;
  member_id: string;
  member_name: string;
  shift_id: string;
  day: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tip.declaration.add': { input: DeclarationIn; output: DeclarationOut };
  }
}
