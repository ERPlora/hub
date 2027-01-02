// The apps of the business as lines of the index of the assistant of the browser. Each app that is on goes with its name
// and what it is for, so its model knows that «the agent» is the Agent app and not itself; the ones that are off go by
// name, so it says that an app is off instead of doing the same with another one. Which ones are on or off, the session
// says, live; their names and what they are for it does not have, so they are read from the Apps screen's own list, once.
// The session lists only the apps the person's role sees: the ones on it does not see come from that list too, so the
// model knows that «the agent» is the Agent app even when the role may not assign it.
import type { LiveClient } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';

const ON_HEADER = 'Apps on, by id — the name the person calls each one: what it is for';

interface Known {
  name: string;
  summary: string;
  state: string;
}

/** The lines of the apps the session says are on, by their id, name and what each is for, and of the ones off: `Apps off:
 *  Reservas (reservation)`; none when it says neither. */
export function appsTold() {
  /** Each app by its id, in each language the list was read in. */
  const read = new Map<string, Map<string, Known>>();

  async function learn(client: LiveClient, language: string): Promise<void> {
    try {
      const { apps } = await client.api.call('base.app.list', {});
      read.set(language, new Map(apps.map(({ id, name, summary, state }) => [id, { name, summary, state }])));
    } catch {
      // The apps off are still named by their id, which the model can tell the person; the next message reads again.
    }
  }

  function onLines(ids: string[], known: Map<string, Known>): string {
    const lines = ids.flatMap((id) => {
      const app = known.get(id);
      return app ? [`${id} — ${app.name}: ${app.summary}`] : [];
    });
    return lines.length ? [ON_HEADER, ...lines].join('\n') : '';
  }

  function offLine(ids: string[], known: Map<string, Known>): string {
    const named = ids.map((id) => {
      const app = known.get(id);
      return app ? `${app.name} (${id})` : id;
    });
    return named.length ? `Apps off: ${named.join(', ')}` : '';
  }

  return async (client: LiveClient, session: SessionMe | undefined): Promise<string> => {
    const apps = session?.apps ?? [];
    const on = apps.filter(({ state }) => state === 'on').map(({ label }) => label);
    const off = apps.filter(({ state }) => state === 'off').map(({ label }) => label);
    if (on.length === 0 && off.length === 0) return '';
    const language = session?.language ?? '';
    if (!read.has(language)) await learn(client, language);
    const known = read.get(language) ?? new Map<string, Known>();
    const listed = new Set(apps.map(({ label }) => label));
    const unseen = [...known].filter(([id, { state }]) => state === 'on' && !listed.has(id)).map(([id]) => id);
    return [onLines([...on, ...unseen], known), offLine(off, known)].filter(Boolean).join('\n\n');
  };
}
