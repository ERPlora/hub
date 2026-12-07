// Types of apps/verifactu/schemas/diagnostics.py for the SDK; what they follow, in ./fields.
import type { Environment, NoInput, Route, WaitOut } from './fields';
import type { RecordSummaryOut } from './records';

export interface DiagnosticOut {
  ran_at: string;
  environment: Environment;
  route: Route;
  issuer_ready: boolean;
  route_ready: boolean;
  gateway_configured: boolean;
  gateway_ready: boolean | null;
  gateway_detail: string;
  can_send: boolean;
  reasons: WaitOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'verifactu.diagnostic.last': { input: NoInput; output: { result: DiagnosticOut | null } };
    'verifactu.diagnostic.run': { input: NoInput; output: DiagnosticOut };
    'verifactu.test_invoice.create': { input: NoInput; output: { invoice_id: string; number: string; record: RecordSummaryOut } };
  }
}
