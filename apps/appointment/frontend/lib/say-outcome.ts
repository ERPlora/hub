import { toast } from '@erplora/ui/shell';

import { type OutcomeText, outcomeSentence } from './outcome';

/** What booking or editing a series did, in a toast; one with dates left out stays until it is closed. */
export function sayOutcome(outcome: OutcomeText): void {
  const skipped = outcome.skipped.length > 0;
  toast({ id: 'appointment-series-outcome', message: outcomeSentence(outcome), tone: skipped ? 'warning' : 'success', duration: skipped ? 0 : undefined });
}
