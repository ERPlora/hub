// The long Spanish texts screens-text-fits.spec.ts puts in the business before it walks the screens, through each
// app's own API, and how it takes them away: names as long as real ones, a morning of the agenda booked with them
// online, so that the inbox of Online bookings lists them too, a service of each pricing for the till, two orders ahead
// waiting in Online orders (for delivery and for pickup, at an hour of two digits), a reservation of today at a table and a
// guest waiting for one, another at a table whose check is open, so that the lists of Reservations show their phone and table, an automation that ran, and a
// record of each app for each of its screens of one record, the ones with its id in the address (the sheets of a
// record are text-fits-records.ts's), and a website draft as long as a real one (text-fits-website.ts).
import { type BrowserContext, expect, type Page } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { relayPass } from './outbox-relay';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, salonCleanUpWhere } from './appointment-helpers';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { cardDeletes } from './customer-helpers';
import { madridDay, openTheBook } from './reservation-helpers';
import { createItem } from './demo-items';
import { expenseToReview, forgetExpenses, insertExpense } from './expense-helpers';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { createProduct } from './inventory-helpers';
import { cleanInvoices, deleteQuotes, ensureIssuer, issueManualInvoice, snapshotSeries } from './invoice-helpers';
import { deliverTo, deliveryOrders, openTodayForPickup, pickupOrders, publicCall, sendDelivery } from './online-order-helpers';
import { OWNER } from './saas-sign-in';
import { post } from './service-helpers';
import { clock, untilMidnight, wallTime } from './table-clock';
import { GUEST, LATER, type RecordScreen } from './text-fits-records';
import { removeDirectories, seedDirectories } from './text-fits-directories';
import { removeRows, seedRows } from './text-fits-rows';
import { removeLongSite, seedLongSite } from './text-fits-website';
import { recordOf } from './verifactu-records-helpers';

/** The booked day: a Monday six weeks ahead, open from 09:00 to 20:00. */
export const BOOKED_DAY = aMonday(1);

/** Where the walk opens a screen: the agenda, on the booked day. */
export const addressOf = (screen: string): string => (screen === '/appointment/agenda' ? `${screen}?date=${BOOKED_DAY}` : screen);

const CUSTOMERS = ['Lucía Gómez Santamaría', 'Marina Sotelo Barrientos', 'Inés Martínez de la Fuente', 'Rosa Díaz Carrasco', 'Carmen Olmedo Villanueva'];
const SERVICES = [
  { name: 'Corte de mujer con lavado y peinado', duration_minutes: 30 },
  { name: 'Mechas balayage con matiz y tratamiento', duration_minutes: 45 },
];
/** One of each pricing but the fixed one, never booked: at the till their price says how it is priced beside the duration. */
const PRICINGS = [
  { name: 'Mechas a mano alzada', duration_minutes: 120, price: 6000, pricing_type: 'variable' },
  { name: 'Recogido de novia', duration_minutes: 150, price: 125000, pricing_type: 'from' },
  { name: 'Asesoría de imagen', duration_minutes: 120, price: 6000, pricing_type: 'hourly' },
  { name: 'Prueba de color', duration_minutes: 15, price: 0, pricing_type: 'free' },
];
const STAFF = [
  { first_name: 'María del Carmen', last_name: 'Fernández-Villaverde' },
  { first_name: 'Ana Belén', last_name: 'Rodríguez Montenegro' },
];
const OPEN_DAY = 'Apertura de los lunes por la mañana';
/** Each booking: the customer, the service and the professional (their place above) and its time. */
const BOOKINGS = [
  [0, 0, 0, '10:00'],
  [1, 1, 0, '10:30'],
  [2, 0, 0, '11:15'],
  [3, 1, 1, '10:00'],
  [4, 0, 1, '10:45'],
] as const;
const CATEGORY = 'Entrantes y raciones para compartir';
const PRODUCT = 'Croquetas caseras de jamón ibérico de bellota';
const ZONE = 'Terraza cubierta del patio interior';
/** Today's reservation at the zone's free table is `GUEST`'s; `LATER` has the one at the table with a check open, and `WAITING` waits for one. The book is open today with a slot whose maximum is `BOOK.sentinel`, by which it is known again to take it away. */
const WAITING = 'Begoña Larrañaga de Urquijo';
const BOOK = { sentinel: 61, reason: 'Reservas de la terraza cubierta del patio' };
const GUESTS = `in (${[GUEST.name, LATER, WAITING].map((name) => `'${name}'`).join(', ')})`;
/** The order ahead: today open all day, a delivery zone, and who orders it and where it goes. */
const AHEAD_DAY = 'Encargos de hoy para llevar a domicilio';
const DELIVERY_ZONE = 'Centro histórico y barrio de las Letras';
const DELIVERY = { name: 'Margarita Villalobos de Castro', phone: '600 444 555', address: 'Calle de la Virgen de los Peligros 14, 3.º izquierda', postal_code: '28013' };
const PICKUP = { name: 'Leonor Castellanos de la Vega', phone: '600 555 666' };
/** The hour both orders ahead are for: two digits on each side, as wide as an hour is written («12:30 PM»). */
const AHEAD_AT = 12 * 60 + 30;
const AUTOMATION = 'Avisar a la encargada cuando una venta grande se queda sin cobrar';
/** Goes on only for a total of 100 € or more, then creates a task, its title a sentence around a datum inserted in it: it
 *  was granted nothing, so that step stops it. The steps after it never run: one of each other kind, so that the walk
 *  opens the form of every kind of step, with its «More options». */
const AUTOMATION_STEPS = [
  { id: 'big', kind: 'condition', when: { 'input.total': { gte: 10000 } } },
  { id: 'task', kind: 'command', operation: 'task.task.create', params: { title: 'Llamar a la mesa de la terraza por la cuenta de {{input.total}}!' } },
  { id: 'count', kind: 'query', operation: 'customer.customer.list', params: { search: 'Terraza del patio' }, result: 'count' },
  { id: 'pause', kind: 'delay', seconds: 2 * 3600 },
  { id: 'call', kind: 'http', method: 'POST', url: 'https://reservas.example.com/avisos/venta-grande', headers: {}, body: '', timeout: 10 },
  {
    id: 'ask',
    kind: 'ask',
    title: '¿Llamamos a la mesa de la terraza por la cuenta de {{input.total}}?',
    details: '',
    role: '',
    hours: 24,
    on_no: 'stop',
    on_timeout: 'no',
  },
  { id: 'helper', kind: 'assistant', prompt: 'Busca quién atendió la mesa de la terraza y apúntale la cuenta pendiente', tools: [], mode: 'ask', max_rounds: 6 },
  { id: 'notify', kind: 'command', operation: 'whatsapp_inbox.message.notify', params: { phone: 'input.phone', text: 'Tu cuenta de {{input.total}} sigue abierta' } },
];
/** The steps whose form the walk opens, each in a screen of its own: the editor shows one open at a time. A condition
 *  says its rows in its own form, with no «More options»; it and a wait hold no text with data inserted in it. */
const OPENED_STEPS = ['big', 'task', 'count', 'pause', 'call', 'ask', 'helper', 'notify'];
const WITHOUT_OPTIONS = new Set(['big']);
const WITHOUT_TEXTS = new Set(['big', 'pause']);
/** The names of the records whose screens of one record the seeds above leave without one. The buyer's starts with
 *  «e2e»: the clean-up of invoices then also takes away the documents a run that fell left. */
const ROLE = 'Encargada de sala y terraza con caja y reservas';
const MENU = 'Menú del día con primero, segundo, postre y bebida';
const PRICE_LIST = 'Tarifa de grupos y celebraciones en la terraza cubierta';
/** Its validity from one year into the next, the longest its column of the lists says («20 dic 2026 – 1 ene 2027»); its
 *  tax, the business's own, says «Según el negocio». */
const PRICE_LIST_VALID = { valid_from: `${new Date().getFullYear()}-12-20`, valid_until: `${new Date().getFullYear() + 1}-01-01` };
const REPORT = 'Ventas de la terraza cubierta por franjas y camareros';
const ITEM = 'Revisar la instalación eléctrica de los toldos de la terraza';
const BUYER = 'e2e Talleres y Reformas Hermanos Fernández-Villaverde SL';
const STATIONER = 'Papelería y material de oficina del barrio de Chamberí';
/** Name the documents of the receipt to review and of an expense confirmed, so that the Panel of Expenses draws its
 *  bars by category: the Panel sums their VAT lines' bases, and one as wide as a real one leaves its name less room. */
const RECEIPT = 'text-fits-receipt';
const SPENT = 'text-fits-spent';
const SPENT_ROWS = `select id from expense_expense where file_key = 'e2e/${SPENT}.pdf'`;

/** The screens of one record the walk opens, with the seed's record in them: filled by `seedLongTexts`. */
export const recordScreens: RecordScreen[] = [];

/** The cash session the seed opens, so the till shows its tiles rather than the door to open one. */
const opened = new Set<string>();

const quoted = (names: string[]): string => names.map((name) => `'${name}'`).join(', ');
const SALON_NAMES = `in (${quoted([...CUSTOMERS, ...[...SERVICES, ...PRICINGS].map((s) => s.name), ...STAFF.map((s) => s.first_name), OPEN_DAY, AHEAD_DAY])})`;
const ZONE_SESSIONS = `select id from table_tablesession where table_id in (select id from table_table where zone_id in (select id from table_zone where name = '${ZONE}'))`;
const AHEAD_ORDERS = `select id from online_order_order where customer_id in (select id from customer_customer where name in (${quoted([DELIVERY.name, PICKUP.name])}))`;
const DELIVERY_ZONES = `select id from online_order_deliveryzone where name = '${DELIVERY_ZONE}'`;

/** Takes away what `seedLongTexts` puts, also what a run that fell left behind. */
export async function removeLongTexts(context: BrowserContext): Promise<void> {
  // Before the cash session it opened: a tip keeps its session.
  await removeRows(context);
  forgetSessions(opened);
  opened.clear();
  recordScreens.length = 0;
  await removeLongSite(context);
  removeDirectories();
  deleteFlowsNamed(AUTOMATION);
  const checks = psql(`select order_id from table_tablesession where order_id is not null and id in (${ZONE_SESSIONS})`).split('\n').filter(Boolean);
  psql(
    [
      `delete from table_sessionmove where session_id in (${ZONE_SESSIONS})`,
      `delete from table_tablesession where id in (${ZONE_SESSIONS})`,
      ...(checks.length ? [`delete from sale_orderline where order_id in (${quoted(checks)})`, `delete from sale_order where id in (${quoted(checks)})`] : []),
      `delete from online_order_orderline where order_id in (${AHEAD_ORDERS})`,
      `delete from online_order_order where id in (${AHEAD_ORDERS})`,
      `delete from online_order_deliverypostalcode where zone_id in (${DELIVERY_ZONES})`,
      `delete from online_order_deliveryzone where id in (${DELIVERY_ZONES})`,
      ...salonCleanUpWhere(SALON_NAMES),
      ...cardDeletes(`select id from customer_customer where name in (${quoted([...CUSTOMERS, DELIVERY.name, PICKUP.name])})`),
      `delete from table_hold where source_ref in (select id::text from reservation_reservation where guest_name ${GUESTS})`,
      `delete from reservation_reservation where guest_name ${GUESTS}`,
      `delete from reservation_waitlistentry where guest_name ${GUESTS}`,
      `delete from reservation_timeslot where max_reservations = ${BOOK.sentinel}`,
      `delete from schedule_overrideinterval where override_id in (select id from schedule_override where reason = '${BOOK.reason}')`,
      `delete from schedule_override where reason = '${BOOK.reason}'`,
      `delete from table_table where zone_id in (select id from table_zone where name = '${ZONE}')`,
      `delete from table_zone where name = '${ZONE}'`,
      `delete from base_businessrole where name = '${ROLE}'`,
      `delete from combo_combo where name = '${MENU}'`,
      `delete from pricing_pricelist where name = '${PRICE_LIST}'`,
      `delete from reports_block where report_id in (select id from reports_report where title = '${REPORT}')`,
      `delete from reports_report where title = '${REPORT}'`,
      `delete from demo_itemline where item_id in (select id from demo_item where name = '${ITEM}')`,
      `delete from demo_item where name = '${ITEM}'`,
    ].join('; '),
  );
  psql(`delete from expense_expensetaxline where expense_id in (${SPENT_ROWS})`);
  forgetExpenses([RECEIPT, SPENT]);
  deleteQuotes(`select id from invoice_quote where customer_name = '${BUYER}'`);
  cleanInvoices();
  await pickupOrders(context, false);
  await deliveryOrders(context, false);
  for (const [list, remove, name] of [
    ['/inventory/products', '/inventory/products/delete', PRODUCT],
    ['/inventory/categories', '/inventory/categories/delete', CATEGORY],
  ]) {
    const rows = await api<{ rows: { id: string; name: string }[] }>(context, A, 'GET', `${list}?limit=100&search=${encodeURIComponent(name)}`);
    for (const row of rows.data.rows.filter((r) => r.name === name)) {
      expect((await api(context, A, 'POST', remove, { id: row.id })).status, `${remove} ${name}`).toBeLessThan(300);
    }
  }
}

/** The salon's long names, its open day and its morning of appointments. */
async function seedSalon(context: BrowserContext): Promise<void> {
  const customers = [];
  for (const name of CUSTOMERS) {
    customers.push(await post<{ id: string }>(context, '/customer/customers', { name, phone: `6${String(Math.random()).slice(2, 10)}` }));
  }
  const services = [];
  for (const service of SERVICES) {
    services.push(await post<{ id: string }>(context, '/service/services', { ...service, price: 3500, tax_category_key: 'service.generic' }));
  }
  for (const service of PRICINGS) await post(context, '/service/services', { ...service, tax_category_key: 'service.generic' });
  const members = [];
  for (const member of STAFF) {
    const made = await post<{ id: string }>(context, '/staff/members', member);
    for (const service of services) await post(context, '/service/assignments/assign', { service_id: service.id, member_id: made.id }, 200);
    members.push(made);
  }
  const intervals = [{ open_time: '09:00', close_time: '20:00' }];
  await post(context, '/schedule/special_days', { date: BOOKED_DAY, name: OPEN_DAY, is_closed: false, intervals });
  for (const [customer, service, member, time] of BOOKINGS) {
    await post(context, '/appointment/appointments', {
      customer_id: customers[customer].id,
      services: [{ service_id: services[service].id }],
      staff_id: members[member].id,
      start: `${BOOKED_DAY}T${time}`,
      source: 'online',
    });
  }
}

/** The restaurant's long names: a category with its product, open at the till, and a zone with two tables, one
 *  with the product on its check; the product, ordered ahead for delivery. */
async function seedRestaurant(context: BrowserContext): Promise<void> {
  const category = await post<{ id: string }>(context, '/inventory/categories', { name: CATEGORY });
  const product = await createProduct(context, { name: PRODUCT, sku: `TXT-${Date.now().toString(36)}`, category_ids: [category.id] });
  await freshSession(context, opened);
  const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '12', capacity: 6 });
  await seedOrderAhead(context, product.id);
  const taken = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '14', capacity: 6 });
  const seated = await post<{ order_id: string }>(context, '/table/sessions/open', { table_id: taken.id, guests_count: 4 });
  await post(context, '/sale/orders/add_line', { order_id: seated.order_id, product_id: product.id, quantity: '2' }, 200);
  await seedBook(context, { free: table.id, taken: taken.id });
}

/** Today's reservations at the `free` table and at the `taken` one, and a guest waiting for one, two minutes from now: nobody books a time gone. After
 *  the orders ahead, which wait for the business's midnight in its last minutes. */
async function seedBook(context: BrowserContext, tables: { free: string; taken: string }): Promise<void> {
  const day = madridDay(0);
  await openTheBook(context, { ...BOOK, day });
  const now = await api<{ current_time: string }>(context, A, 'GET', '/schedule/is_open');
  const [hours, minutes] = now.data.current_time.split(':').map(Number);
  const today = { date: day.date, party_size: 4, guest_phone: GUEST.phone };
  const at = clock(hours * 60 + minutes + 2);
  for (const [guest, table] of [[GUEST.name, tables.free], [LATER, tables.taken]]) {
    await post(context, '/reservation/reservations', { ...today, guest_name: guest, time: at, table_id: table });
    await reserveTableOf(context, guest);
  }
  await post(context, '/reservation/waitlist', { ...today, guest_name: WAITING, preferred_time: at });
}

/** The table of `guest`'s reservation painted with it, for as long as a walk may take: the reservation confirmed, and
 *  Tables told as the worker tells it. */
async function reserveTableOf(context: BrowserContext, guest: string): Promise<void> {
  const booked = psql(`select id from reservation_reservation where guest_name = '${guest}'`);
  await post(context, '/reservation/reservations/confirm', { id: booked }, 200);
  relayPass();
  psql(`update table_hold set held_until = now() + interval '3 hours' where source_ref = '${booked}'`);
}

/** From this minute of the business's day no time is left to order ahead for: the seed waits for its midnight. */
const LAST_AHEAD = 24 * 60 - 3;

/** Two orders ahead of `productId`, for delivery and for pickup, sent from the business's public page as a customer
 *  does and then moved to `AHEAD_AT`, whatever the hour of the run: the business only takes a time still to come, so
 *  they go out for two minutes from now, and in its last minutes the seed first waits for its midnight. */
async function seedOrderAhead(context: BrowserContext, productId: string): Promise<void> {
  const [hour, minute] = wallTime(new Date()).time.split(':').map(Number);
  if (hour * 60 + minute >= LAST_AHEAD) await new Promise((done) => setTimeout(done, untilMidnight(new Date()) + 1_000));
  await openTodayForPickup(context, AHEAD_DAY);
  await deliverTo(context, { name: DELIVERY_ZONE, postal_codes: [DELIVERY.postal_code], min_order: 0, delivery_fee: 250 });
  const now = await api<{ current_time: string }>(context, A, 'GET', '/schedule/is_open');
  const [hours, minutes] = now.data.current_time.split(':').map(Number);
  const soon = hours * 60 + minutes + 2;
  expect(soon, 'a time still to come today, for the orders ahead').toBeLessThan(24 * 60);
  const line = { product_id: productId, quantity: 2 };
  const phone = await context.newPage();
  try {
    await sendDelivery(phone, line, { ...DELIVERY, time: clock(soon) });
    const pickup = await publicCall(phone, 'online_order.public.send', { lines: [line], pickup: { ...PICKUP, time: clock(soon) } });
    expect(pickup.status, JSON.stringify(pickup.body)).toBe(200);
  } finally {
    await phone.close();
  }
  psql(`update online_order_order set pickup_at = pickup_at + interval '${AHEAD_AT - soon} minutes' where id in (${AHEAD_ORDERS})`);
}

/** An automation started by hand that ran twice: once it stopped at its condition, once by an error. Its editor and
 *  its History go to `recordScreens`. */
async function seedAutomation(context: BrowserContext): Promise<void> {
  const id = await manualFlow(context, AUTOMATION, AUTOMATION_STEPS, []);
  for (const [total, status] of [[2500, 'stopped'], [25000, 'failed']] as const) {
    const ran = await api<{ status: string }>(context, A, 'POST', '/flow/flows/run', { id, input: { total } });
    expect(ran.status, JSON.stringify(ran.data)).toBe(200);
    expect(ran.data.status, `the run of a total of ${total}`).toBe(status);
  }
  const editor = `/flow/automations/${id}`;
  recordScreens.push(
    ...OPENED_STEPS.map((step) => ({
      screen: `editor of an automation, the step ${step} open`,
      address: editor,
      open: openStep(step),
      whole: WITHOUT_TEXTS.has(step) ? undefined : '.flow-value__box',
    })),
    { screen: 'history of an automation', address: `${editor}?tab=history` },
  );
}

/** Opens the step `id` in the editor and, but for a condition, its «More options»: their labels are measured too. */
const openStep =
  (id: string) =>
  async (page: Page): Promise<void> => {
    await shown(page).locator(`[data-testid=flow-step-open-${id}]`).click();
    if (!WITHOUT_OPTIONS.has(id)) await shown(page).locator(`[data-testid=flow-step-options-toggle-${id}]`).click();
  };

/** A record of each app whose screen of one record the seeds above leave without one, issued, sent or opened as a
 *  person does: an invoice with its record of VeriFactu, a quote, a receipt to review (straight in the database: it is
 *  born from a document). Their screens go to `recordScreens`; `whole`, where the record's name is in no text. */
async function seedSamples(context: BrowserContext): Promise<void> {
  const role = await post<{ key: string }>(context, '/roles', { based_on: 'hub_employee', name: ROLE }, 200);
  const menu = await post<{ id: string }>(context, '/combo/combos', { name: MENU, price: 1450, tax_category_key: 'product.generic' });
  const prices = await post<{ id: string }>(context, '/pricing/price_lists', { code: 'TXT-TERRAZA', name: PRICE_LIST, ...PRICE_LIST_VALID });
  const report = await post<{ id: string }>(context, '/reports/reports', { title: REPORT, sources: [{ key: 'sales', params: {} }] });
  const item = await createItem(context, A, ITEM);
  snapshotSeries();
  await ensureIssuer(context);
  const invoice = await issueManualInvoice(context, BUYER);
  const record = await recordOf(context, invoice.id);
  const line = { description: 'Toldos motorizados para la terraza cubierta', quantity: '2', unit_price: 45000, tax_rate: '21' };
  const quote = await post<{ id: string; number: string }>(context, '/invoice/quotes', { customer_name: BUYER, lines: [line] });
  const customer = psql(`select id from customer_customer where name = '${CUSTOMERS[0]}'`);
  const person = psql(`select username from auth_user where email = '${OWNER.email}'`);
  const receipt = expenseToReview(RECEIPT, 'receipt', STATIONER);
  insertExpense(SPENT, 'TXT-2026-0001', { supplier: STATIONER, total: 1234568 });
  psql(`insert into expense_expensetaxline (id, expense_id, base, rate, tax, position) select gen_random_uuid(), id, 1020304, 21, 214264, 0 from expense_expense where id in (${SPENT_ROWS})`);
  recordScreens.push(
    { screen: 'page of a person', address: `/employees/${person}`, whole: '[data-testid=person-data]' },
    { screen: 'page of a role', address: `/employees/roles/${role.key}`, says: ROLE },
    { screen: 'a cash session', address: `/cash_register/sessions/${[...opened][0]}`, whole: '[data-testid=cash-register-detail-title]' },
    { screen: 'a menu', address: `/combo/menus/${menu.id}`, says: MENU },
    { screen: 'card of a customer', address: `/customer/customers/${customer}`, says: CUSTOMERS[0] },
    { screen: 'an item of the demo', address: `/demo/items/${item.id}`, says: ITEM },
    { screen: 'an item of the demo, edited', address: `/demo/items/${item.id}/edit` },
    { screen: 'review of a receipt', address: `/expense/expenses/${receipt}`, whole: '[data-testid=expense-form-number]', says: /Número de factura|Invoice number/ },
    { screen: 'an invoice', address: `/invoice/invoices/${invoice.id}`, says: invoice.number },
    { screen: 'a quote', address: `/invoice/quotes/${quote.id}`, says: quote.number },
    { screen: 'a quote to invoice', address: `/invoice/quotes/${quote.id}/invoice` },
    { screen: 'a price list', address: `/pricing/lists/${prices.id}`, says: PRICE_LIST },
    { screen: 'a report', address: `/reports/reports/${report.id}` },
    { screen: 'a record of VeriFactu', address: `/verifactu/records/${record.id}`, whole: '[data-testid=verifactu-record-title]' },
  );
}

/** Puts the long texts in the business at `A`, its apps on, after taking away any a run before left. */
export async function seedLongTexts(context: BrowserContext): Promise<void> {
  await removeLongTexts(context);
  await seedSalon(context);
  await seedRestaurant(context);
  await seedAutomation(context);
  await seedSamples(context);
  recordScreens.push(...(await seedRows(context)));
  seedDirectories();
  await seedLongSite(context);
}
