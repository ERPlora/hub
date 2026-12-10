// How the table's page measures a dish, as the server says it: whole portions of what is sold by the unit, and of what
// is sold by a measure (a kilo, a litre, an hour) its quantity in that unit, typed as the till types it.

/** What a dish's price is for and how its quantity is typed («32,00 € / kg», 0,532 kg). */
export interface MeasureOut {
  /** What its quantity counts: `ud`, whole portions; `kg`, `l`, `h`…, a measure typed with decimals. */
  unit: string;
  /** The smallest change of its quantity («1», «0.001»). */
  step: string;
  /** How much of `pricing_unit` its price is for. */
  price_quantity: string;
  pricing_unit: string;
  /** How many of its price's quantity one of its unit is, as numerator and denominator. */
  price_ratio: [number, number];
}
