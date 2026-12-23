// flow: KITCHEN-F10
// Kitchen → Display with more tickets on the line than a live answer carries: the first ones show, the tab counts them
// all, a notice says so, and the board follows what happens to one that was not showing. A station and back to «All» shows
// the station's own and then the whole line again. The station a run creates, «E2E full grill», is deleted after it.
import { expect, test } from '@playwright/test';

import { cleanTickets } from './kitchen-helpers';
import { FLEET_SIZES, testid } from './page-on-view';
import { psql } from './psql';
import { capturedFitting } from './screen';
import { ownerPage, post } from './service-helpers';

const LABEL = 'E2E full';
const TICKETS = 225;
const DISHES = ['Entrecot a la brasa', 'Merluza al pil-pil', 'Ensalada de la casa', 'Croquetas de jamón'];

/** The columns of `table` but `changed`, to copy a row with those changed. */
const copied = (table: string, changed: string[]): string =>
  psql(
    `select string_agg(quote_ident(column_name), ', ') from information_schema.columns where table_schema = 'public' and table_name = '${table}' and column_name not in (${changed.map((name) => `'${name}'`).join(', ')})`,
  ).trim();

/** Copies the ticket `id` until there are `TICKETS`, each sent a minute after the one before. */
function fillTheLine(id: string): void {
  const ticket = copied('kitchen_ticket', ['id', 'number', 'label', 'received_at']);
  const dish = copied('kitchen_ticketitem', ['id', 'ticket_id']);
  psql(
    [
      `insert into kitchen_ticket (id, number, label, received_at, ${ticket}) select gen_random_uuid(), 'E2E-' || lpad(n::text, 4, '0'), '${LABEL} ' || n, received_at + n * interval '1 minute', ${ticket} from kitchen_ticket, generate_series(2, ${TICKETS}) n where id = '${id}'`,
      `insert into kitchen_ticketitem (id, ticket_id, ${dish}) select gen_random_uuid(), t.id, ${dish.split(', ').map((name) => `i.${name}`).join(', ')} from kitchen_ticketitem i, kitchen_ticket t where i.ticket_id = '${id}' and t.label like '${LABEL} %' and t.id <> '${id}'`,
    ].join('; '),
  );
}

function cleanRun(): void {
  cleanTickets(LABEL);
  psql("delete from kitchen_station where name like 'E2E full %'");
}

test.beforeAll(cleanRun);
test.afterAll(cleanRun);

test('KITCHEN-F10: a line longer than the board shows its first tickets, counts them all and says so', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/display');
  try {
    const first = await post<{ id: string }>(context, '/kitchen/tickets', {
      label: `${LABEL} 1`,
      items: DISHES.map((name) => ({ name, notes: 'Sin sal, la salsa aparte' })),
    });
    // Before anything else on the line, so that it is the first card.
    psql(`update kitchen_ticket set received_at = now() - interval '2 days' where id = '${first.id}'`);
    fillTheLine(first.id);
    const station = await post<{ id: string }>(context, '/kitchen/stations', { name: `${LABEL} grill`, color: '#E03131' });
    psql(`update kitchen_ticketitem set station_id = '${station.id}' where ticket_id in (select id from kitchen_ticket where label in ('${LABEL} 2', '${LABEL} ${TICKETS - 1}'))`);
    await page.reload();

    const cards = testid(page, 'kitchen-display-grid').locator('article');
    const notice = testid(page, 'kitchen-display-truncated');
    await expect(cards.first()).toContainText(`${LABEL} 1`);
    await expect(testid(page, 'kitchen-display-error')).toHaveCount(0);
    const total = Number(await testid(page, 'kitchen-display-count-tickets').innerText());
    const shown = await cards.count();
    expect(total).toBeGreaterThanOrEqual(TICKETS);
    expect(shown).toBeGreaterThan(50);
    expect(shown).toBeLessThan(total);
    await expect(notice).toHaveText(new RegExp(`: ${shown} (of|de) ${total}\\.`));
    for (const size of FLEET_SIZES) {
      const at = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await notice.scrollIntoViewIfNeeded();
      await capturedFitting(page, `kitchen-board-full-${at}`, at);
    }

    await testid(page, `kitchen-display-station-${station.id}`).click();
    await expect(cards).toHaveCount(2);
    await expect(notice).toHaveCount(0);
    await testid(page, 'kitchen-display-station-all').click();
    await expect(cards).toHaveCount(shown);
    await expect(notice).toBeVisible();

    const last = psql(`select id from kitchen_ticket where label = '${LABEL} ${TICKETS}'`).trim();
    await expect(testid(page, `kitchen-card-${last}`)).toHaveCount(0);
    await post(context, '/kitchen/tickets/set_rush', { ticket_id: last, rush: true }, 200);
    await expect(cards.first()).toContainText(`${LABEL} ${TICKETS}`);

    await testid(page, 'kitchen-display-view-ready').click();
    await expect(notice).toHaveCount(0);
  } finally {
    await context.close();
  }
});
