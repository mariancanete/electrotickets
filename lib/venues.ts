import { filterUpcomingEvents, getPublishedEvents, getUpcomingPublishedEvents, isPastEvent } from "@/lib/events";
import { slugify } from "@/lib/slugify";
import type { EventRecord } from "@/types/event";

/**
 * Páginas de venue (`/venues/[slug]`).
 *
 * Search Console de diciembre 2026 muestra búsquedas del lugar sin artista: "mute mar del
 * plata 2027", "mute enero 2027", "fechas mute 2027", "entradas mute 2027", y Google sugiere
 * "Mute fechas 2027" y "Mute entradas" debajo de cada búsqueda de un artista en Mute. Ninguna
 * página del sitio apuntaba a eso: caían en el detalle de una fecha cualquiera.
 *
 * La página del venue junta todas sus fechas vigentes y, como cada detalle enlaza a ella,
 * reparte autoridad entre todas las fechas del mismo lugar: lo que posiciona CamelPhat en Mute
 * ayuda a Solomun, Argy o Massano en Mute.
 *
 * No hay tabla nueva: los venues salen de `venue_name` de los eventos publicados.
 */

export type Venue = {
  name: string;
  slug: string;
  upcoming: EventRecord[];
  past: EventRecord[];
};

const PAST_LIMIT = 6;

export function venueSlug(name: string) {
  return slugify(name);
}

export function venuePath(name: string) {
  return `/venues/${venueSlug(name)}`;
}

function eventVenueName(event: Pick<EventRecord, "venue_name">) {
  return event.venue_name?.trim() || "";
}

export async function getVenueBySlug(slug: string): Promise<Venue | null> {
  const events = await getPublishedEvents();
  const matches = events.filter((event) => {
    const name = eventVenueName(event);
    return name && venueSlug(name) === slug;
  });
  if (!matches.length) return null;

  const upcoming = filterUpcomingEvents(matches).sort(byDate);
  const past = matches
    .filter(isPastEvent)
    .sort((a, b) => byDate(b, a))
    .slice(0, PAST_LIMIT);

  const reference = upcoming[0] || past[0] || matches[0];
  return { name: eventVenueName(reference), slug, upcoming, past };
}

/** Venues con al menos una fecha vigente. Alimenta el sitemap y la generación estática. */
export async function getUpcomingVenues() {
  const events = await getUpcomingPublishedEvents();
  const venues = new Map<string, { name: string; slug: string; lastModified: number }>();

  for (const event of events) {
    const name = eventVenueName(event);
    const slug = name ? venueSlug(name) : "";
    if (!slug) continue;
    const modified = new Date(event.updated_at || event.created_at || event.starts_at).getTime();
    const current = venues.get(slug);
    if (!current || modified > current.lastModified) venues.set(slug, { name, slug, lastModified: modified });
  }

  return Array.from(venues.values());
}

function byDate(a: EventRecord, b: EventRecord) {
  return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
}
