// Types of apps/tax/schemas/jurisdiction.py for the SDK; what they follow, in ./fields.d.ts.

/** The tax a territory declares its sales with: its country's VAT, or a region's own (TAX-F11). */
export type TerritoryTaxKind = 'vat' | 'igic' | 'ipsi';
