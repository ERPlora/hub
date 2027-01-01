/** A day (`YYYY-MM-DD`) the server refuses for a manual invoice once its series has one of `last`, which is `today` but on
 *  the first two days of a year: two days before is then of the series of the year that ended. */
export function refusedDay(today: string): { refused: string; last: string } {
  const refused = new Date(Date.parse(`${today}T00:00:00Z`) - 2 * 86_400_000).toISOString().slice(0, 10);
  const year = refused.slice(0, 4);
  return today.startsWith(year) ? { refused, last: today } : { refused: `${year}-12-30`, last: `${year}-12-31` };
}
