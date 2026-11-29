// Types of apps/flow/schemas/stored_secrets.py for the SDK; what they follow, in ./fields.d.ts.
import type { DeletedOut } from './fields';

/** A secret (FLOW-F26): its name, never its value. */
export interface SecretOut {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  updated_by: string;
}
export interface SecretPageOut {
  rows: SecretOut[];
  /** Whether this server can keep secrets (it has its key). */
  available: boolean;
}
export interface SecretSetIn {
  name: string;
  value: string;
}
export interface SecretRefIn {
  name: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.secret.list': { input: Record<string, never>; output: SecretPageOut };
    'flow.secret.set': { input: SecretSetIn; output: SecretOut };
    'flow.secret.delete': { input: SecretRefIn; output: DeletedOut };
  }
}
