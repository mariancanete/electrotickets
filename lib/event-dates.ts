import type { EventRecord } from "@/types/event";

/**
 * Helpers de fecha puros, sin dependencias de Supabase.
 *
 * Viven aparte de `lib/events.ts` porque el panel de administración los necesita del lado
 * del cliente, y ese módulo arrastra el cliente de Supabase al importarse.
 */

/** Cuánto tiempo se mantiene un evento pasado como landing indexable antes de archivarlo. */
export const PAST_EVENT_WINDOW_DAYS = 120;

type EventDates = Pick<EventRecord, "starts_at">;

/**
 * Una fecha está vigente hasta que **empieza**: a esa hora se corta la venta en Bombo, así que
 * sale de la agenda aunque la fiesta siga (regla del dueño, enero de 2027). `end_at` no cuenta.
 */
export function isUpcomingEvent(event: EventDates) {
  if (!event.starts_at) return false;
  return new Date(event.starts_at).getTime() > Date.now();
}

export function isPastEvent(event: EventDates) {
  return Boolean(event.starts_at) && !isUpcomingEvent(event);
}

/** Inicio de la próxima fecha: el momento en que la agenda cambia sola. */
export function getNextStart(events: EventDates[]): string | null {
  return events
    .filter(isUpcomingEvent)
    .reduce<string | null>(
      (next, { starts_at }) => (!next || new Date(starts_at).getTime() < new Date(next).getTime() ? starts_at : next),
      null
    );
}
