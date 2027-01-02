// The searches behind the booking panel's pickers (`Combo` of @erplora/ui): each asks the server for what
// the person types and turns every row into an option. The required apps' lists are read through their
// own operations (Services, Staff), never their models.
//   - A service: the bookable ones of the catalog (`service.service.list_for_sale`), 20 at a time, with its
//     minutes and price as a hint, the price in the business's money («30 min · 20,00 €» in Spain, «30 min ·
//     20,00 zł» in Poland; a dash until it answers); its length and price are kept in `facts` for
//     the panel's minutes. A free service is offered and kept at nothing, whatever price it still has: so
//     the server books it.
//   - A professional: the active, bookable team (`staff.member.list`), narrowed, for every service
//     chosen, to whoever is assigned to it (`service.assignment.eligible`); a service nobody is assigned
//     to leaves the whole team (the diary's rule, as the server applies it).
//   - Her terms: the minutes and price she does each service at (`service.assignment.eligible`: her own,
//     or the catalog's), which the server books; a service without her row keeps the catalog's.
import type { ComboOption, ComboSearch } from '@erplora/ui/components';
import { ApiError, type LiveClient } from '@erplora/ui/sdk';
import type { ServiceSaleOut } from '../../../../frontend/generated/operation-types/service';
import type { AppointmentOut } from '../../../../frontend/generated/operation-types/appointment';
import { formatMoney, type Money } from './format';

const PAGE = 20;
const TEAM = 100;

/** What the panel needs of a service it offered. */
export interface ServiceFacts {
  name: string;
  minutes: number;
  price: number;
  /** It is a free service. */
  free: boolean;
}

const factsOf = (row: Pick<ServiceSaleOut, 'name' | 'duration_minutes' | 'price' | 'pricing_type'>): ServiceFacts => {
  const free = row.pricing_type === 'free';
  return { name: row.name, minutes: row.duration_minutes, price: free ? 0 : row.price, free };
};

const search = (query: string) => (query.trim() ? { search: query.trim() } : {});

export function searchBookableServices(
  client: LiveClient,
  locale: string,
  facts: Map<string, ServiceFacts>,
  money: Money | undefined,
): ComboSearch {
  return async (query) => {
    const page = await client.api.call('service.service.list_for_sale', { ...search(query), limit: PAGE });
    return page.rows
      .filter((row) => row.is_bookable)
      .map((row) => {
        const offered = factsOf(row);
        facts.set(row.id, offered);
        return { id: row.id, label: row.name, hint: `${offered.minutes} min · ${formatMoney(offered.price, locale, money)}` };
      });
  };
}

/** The professionals who may do every service of `serviceIds`, matching `query`. */
export async function eligibleStaff(client: LiveClient, serviceIds: readonly string[], query: string): Promise<ComboOption[]> {
  const team = await client.api.call('staff.member.list', { ...search(query), status: 'active', is_bookable: true, limit: TEAM });
  let allowed = null as Set<string> | null;
  for (const serviceId of serviceIds) {
    const assigned = await client.api.call('service.assignment.eligible', { service_id: serviceId, limit: TEAM });
    if (!assigned.rows.length) continue;
    const ids = new Set(assigned.rows.map((row) => row.member_id));
    allowed = allowed ? new Set([...allowed].filter((id) => ids.has(id))) : ids;
  }
  return team.rows.filter((row) => !allowed || allowed.has(row.id)).map((row) => ({ id: row.id, label: row.full_name }));
}

/** The minutes and price of a service as one professional does it. */
export interface Terms {
  minutes: number;
  price: number;
}

/** The terms an appointment was booked at while `serviceIds` are the services booked: another professional alone changes
 *  neither its price nor its length. None for a new appointment or for other services. */
export function bookedTerms(booked: Pick<AppointmentOut, 'services'> | null, serviceIds: readonly string[]): Map<string, Terms> | null {
  if (!booked || booked.services.map((line) => line.service_id).join() !== serviceIds.join()) return null;
  return new Map(booked.services.map((line) => [line.service_id, { minutes: line.duration_minutes, price: line.price }]));
}

/** The professional's own terms for the services chosen, with the catalog's length and price of each one the
 *  panel has not learned yet (a booking that opened with its services): choosing them here would have read them.
 *  A service that is gone from the catalog keeps nothing (the server refuses it when booking). */
export async function chosenTerms(
  client: LiveClient,
  chosen: { staffId: string | null; services: ComboOption[] },
  facts: Map<string, ServiceFacts>,
): Promise<Map<string, Terms>> {
  for (const service of chosen.services) {
    if (facts.has(service.id)) continue;
    try {
      const row = await client.api.call('service.service.get', { id: service.id });
      facts.set(row.id, factsOf(row));
    } catch (failure) {
      if (!(failure instanceof ApiError && failure.status === 404)) throw failure;
    }
  }
  if (!chosen.staffId) return new Map();
  const own = await ownTerms(client, chosen.staffId, chosen.services.map((service) => service.id));
  for (const [id, terms] of own) if (facts.get(id)?.free) own.set(id, { ...terms, price: 0 });
  return own;
}

/** What `memberId` does each of `serviceIds` at, for the services Services lists her for. */
export async function ownTerms(client: LiveClient, memberId: string, serviceIds: readonly string[]): Promise<Map<string, Terms>> {
  const out = new Map<string, Terms>();
  for (const serviceId of serviceIds) {
    const assigned = await client.api.call('service.assignment.eligible', { service_id: serviceId, limit: TEAM });
    const mine = assigned.rows.find((row) => row.member_id === memberId);
    if (mine) out.set(serviceId, { minutes: mine.duration, price: mine.price });
  }
  return out;
}
