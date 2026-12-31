// Types of base/schemas/operations.py for the SDK (`client.api.call`), written by hand: keep them in step with it and
// with `frontend/generated/operations.json`.

/** `base.OperationDescribeOut`. */
export interface OperationsDescribed {
  /** The contract of each operation by its name: what it is for and the JSON Schema of its data. */
  operations: Record<string, Record<string, unknown>>;
  /** What was not told, and why. */
  notes: string[];
  /** The operations of the app, to name the ones needed; only when no contract is told. */
  choose_from: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.operation.index': { input: Record<string, never>; output: { index: string } };
    'base.operation.describe': { input: { app: string; operations?: string[] }; output: OperationsDescribed };
  }
}
