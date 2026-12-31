// Who did something, as every screen says it: the person or the API key by the name the server gives, the agent in the
// reader's language, or the platform when the server says no person did it (the system, an automation, a recovery),
// never the mark it signs with.
import type { Translate } from './translate';

/** What the agent signs with (`base/actors.py`). */
export const AGENT = 'ERPlora Agent';

/** On its own, in a column or after a date: «Marta Ruiz», «Done by the platform». */
export function whoDidIt(t: Translate, name: string, byPlatform: boolean): string {
  if (byPlatform) return t('base.whoActed.platformDid');
  return name === AGENT ? t('base.whoActed.agentDid') : name;
}

/** Inside a sentence, «Voided by {who}»: «Marta Ruiz», «the platform». */
export function byWhom(t: Translate, name: string, byPlatform: boolean): string {
  if (byPlatform) return t('base.whoActed.platform');
  return name === AGENT ? t('base.whoActed.agent') : name;
}
