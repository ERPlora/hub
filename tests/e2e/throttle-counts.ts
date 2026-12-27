// The limits of the public pages count by address, and every spec of a pass visits from 127.0.0.1: what one spec sent is
// still counted when the next one starts, unless it is forgotten.
import { execFileSync } from 'node:child_process';

import { HUB_DIR } from './paths';

/** In a count's name, this machine's address signed with the Hub's key, as the chat's page keeps its visitors. */
export const SIGNED_DEVICE = '<device>';

/** The counts of `base/throttle.py` named `names`, forgotten in `a`, as when their minutes have passed. */
export function forgetCounts(...names: string[]): void {
  const code = `
import hashlib, hmac
from django.conf import settings
from django.core.cache import cache
from base import throttle
device = hmac.new(settings.SECRET_KEY.encode(), b"127.0.0.1", hashlib.sha256).hexdigest()
for name in ${JSON.stringify(names)}:
    cache.delete(throttle.KEY_PREFIX + name.replace("${SIGNED_DEVICE}", device))
`;
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8' });
}
