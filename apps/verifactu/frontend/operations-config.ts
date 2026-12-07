// What `verifactu.config.get` and the operations that change the configuration answer, from
// apps/verifactu/schemas/config.py; written by hand as the modules of `./operations/`.
import type { RepresentationOut } from './operations/authorisation';
import type { CertificateKind, Environment, Route, WaitOut } from './operations/fields';

export interface ConfigOut {
  environment: Environment;
  /** The route the records go by, never chosen: own with a valid own certificate, erplora without; fixed on going live. */
  route: Route;
  /** ERPlora's route is open to this business here; when not, only the own certificate goes live. */
  erplora_route_available: boolean;
  /** ERPlora's own business, whose records its seal presents in its own name: no authorisation to sign or wait for. */
  presents_own_records: boolean;
  production_since: string | null;
  production_open: boolean;
  can_go_back: boolean;
  gateway_configured: boolean;
  issuer_nif: string;
  issuer_name: string;
  producer: {
    name: string;
    nif: string;
    system_name: string;
    system_id: string;
    version: string;
    installation: string;
    only_verifactu: string;
    multi_ot: string;
    /** IndicadorMultiplesOT: always «S» (ERPlora serves several taxpayers). */
    multiple_ot: string;
  };
  declaration_version: string;
  declaration_url: string;
  account_url: string;
  own_certificate: {
    loaded: boolean;
    holder: string;
    holder_tax_id: string;
    kind: CertificateKind | '';
    uploaded_at: string | null;
    expires_at: string | null;
    expires_in_days: number | null;
    expires_soon: boolean;
    /** What the AEAT's test environment made of it (going live needs it accepted) and, if it refused it, why. */
    aeat_proof: 'untested' | 'accepted' | 'rejected';
    aeat_proof_detail: string;
  };
  representation: RepresentationOut;
  synced_at: string | null;
  route_ready: boolean;
  /** The route could carry the records to the AEAT of production (the Home's «Set up VeriFactu»). */
  route_ready_for_production: boolean;
  reasons: WaitOut[];
  /** Why new sales and invoices are refused now (production without a way to the AEAT); null when they are not. */
  issue_blocker: WaitOut | null;
  live_blockers: WaitOut[];
}
