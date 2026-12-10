// The failed events (deliveries the relay gave up on) a spec writes as the relay leaves them, marked in their payload so
// the spec removes them after.
import { psql } from './psql';

/** A failed event of `hub` marked with `tag`: by default `sale.sale.completed` that Invoicing could not take, with
 *  `error` as its last error. */
export function plantFailed(tag: string, hub: string, error: string, { name = 'sale.sale.completed', app = 'invoice' } = {}): void {
  psql(
    [
      'with e as (insert into live_outboxevent (id, scope_kind, scope_key, name, payload, actor, created_at, delivered_at) ' +
        `values (gen_random_uuid(), 'host', '${hub}', '${name}', '{\\"e2e\\": \\"${tag}\\"}', 'e2e', now(), now()) returning id)`,
      'insert into base_eventdelivery (id, event_id, app_label, depth, status, attempts, next_attempt_at, last_error, delivered_at) ' +
        `select gen_random_uuid(), e.id, '${app}', 0, 'dead', 8, now(), '${error}', null from e`,
    ].join(' '),
    hub,
  );
}

/** Every failed event of `hubs` marked with `tag`, gone. */
export function forgetFailed(tag: string, hubs: readonly string[]): void {
  const events = `select id from live_outboxevent where payload->>'e2e' = '${tag}'`;
  for (const hub of hubs) {
    psql([`delete from base_eventdelivery where event_id in (${events})`, `delete from live_outboxevent where id in (${events})`].join('; '), hub);
  }
}

/** The id of `hub`'s failed event whose last error is `error`. */
export const failedId = (error: string, hub = 'a'): string => psql(`select id from base_eventdelivery where last_error = '${error}'`, hub);
