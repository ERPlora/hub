// Types of apps/verifactu/schemas/chains.py for the SDK; what they follow, in ./fields.
import type { Environment, IssuerIn } from './fields';

export interface ChainOut {
  issuer_nif: string;
  environment: Environment;
  sequence: number;
  last_number: string;
  last_issue_date: string | null;
  last_fingerprint: string;
  anchored_at: string | null;
  anchor_source: string;
  validated_at: string | null;
  valid: boolean | null;
  total: number;
  first_invalid_sequence: number | null;
}

export interface ChainStatusOut {
  issuer_nif: string;
  environment: Environment;
  chains: ChainOut[];
}

export interface ChainValidationOut {
  issuer_nif: string;
  environment: Environment;
  valid: boolean;
  total: number;
  first_invalid_sequence: number | null;
}

export interface RecoveryOut {
  issuer_nif: string;
  environment: Environment;
  sequence: number;
  invoice_number: string;
  fingerprint: string;
  found: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.chain.status': { input: IssuerIn; output: ChainStatusOut };
    'verifactu.chain.validate': { input: IssuerIn; output: ChainValidationOut };
    'verifactu.chain.recover_from_aeat': { input: IssuerIn; output: RecoveryOut };
    'verifactu.chain.recover_manual': { input: IssuerIn & { fingerprint: string; invoice_number: string; issue_date: string }; output: RecoveryOut };
  }
}
