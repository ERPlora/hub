// The apps the business has that are off, as a line of the index of the assistant of the browser, so its model says
// that an app is off instead of doing the same with another one. Which ones are off, the session says, live; their names
// it does not have, so they are read from the Apps screen's own list, once.
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';

/** The line of the apps the session says are off: `Apps off: Reservas (reservation)`, or none. */
export function appsOff() {
  /** The name of each app, by its language and its id. */
  const names = new Map<string, string>();

  async function learn(client: LiveClient, language: string): Promise<void> {
    try {
      const { apps } = await client.api.call('base.app.list', {});
      for (const { id, name } of apps) names.set(`${language} ${id}`, name);
    } catch {
      // The line still names each app by its id, which the model can tell the person; the next message reads again.
    }
  }

  return async (client: LiveClient, session: SessionMe | undefined): Promise<string> => {
    const off = (session?.apps ?? []).filter(({ state }) => state === 'off').map(({ label }) => label);
    if (off.length === 0) return '';
    const language = session?.language ?? '';
    if (off.some((id) => !names.has(`${language} ${id}`))) await learn(client, language);
    const named = off.map((id) => {
      const name = names.get(`${language} ${id}`);
      return name ? `${name} (${id})` : id;
    });
    return `Apps off: ${named.join(', ')}`;
  };
}
