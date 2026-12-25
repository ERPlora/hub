// Who did something, as every screen says it: the person or the API key by the name the server gives, or the platform
// when the server says no person did it (the system, an automation, a recovery), never the mark it signs with.
import type { Translate } from './translate';

/** On its own, in a column or after a date: «Marta Ruiz», «Done by the platform». */
export function whoDidIt(t: Translate, name: string, byPlatform: boolean): string {
  return byPlatform ? t('base.whoActed.platformDid') : name;
}

/** Inside a sentence, «Voided by {who}»: «Marta Ruiz», «the platform». */
export function byWhom(t: Translate, name: string, byPlatform: boolean): string {
  return byPlatform ? t('base.whoActed.platform') : name;
}
