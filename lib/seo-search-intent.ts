import { formatTime, getDayKeyIso } from "@/lib/dates";
import {
  formatSeoDate,
  getEventCity,
  getEventCountry,
  getEventPrimaryPlace,
  getEventYear,
  getHeadliners,
  joinList
} from "@/lib/event-seo";
import { normalizeText } from "@/lib/slugify";
import type { EventFaqItem, EventRecord } from "@/types/event";

/**
 * Experimento de SEO "por búsqueda real" (noviembre 2026).
 *
 * Hoy el título se arma con el título del evento y el venue: "SOLOMUN NYE en Teatro Griego
 * Frank Romero Day, Mendoza 2026 | Entradas". Son 70 caracteres. Google lo descartó y armó uno
 * propio con el h1 ("SOLOMUN NYEen Teatro Griego…"), y la fecha quedó lejos.
 *
 * Search Console de octubre muestra que esa fecha se busca de una sola manera: "solomun
 * mendoza" (629 impresiones, posición 8), "solomun mendoza entradas", "solomun mendoza 2026",
 * "solomun mendoza año nuevo". Nadie buscó "NYE" ni "Teatro Griego". Este experimento arma
 * el título, el h1, la descripción y el FAQ con las palabras que la gente escribe:
 *
 *   SOLOMUN en Mendoza · Año Nuevo 2026 | Entradas      (46 caracteres)
 *
 * Arranca con una sola fecha, la de peor rendimiento. Si en 2–3 semanas mejora en Search
 * Console, se suman los demás slugs a esta lista; las reglas ya son genéricas.
 */
const EXPERIMENT_SLUGS = new Set([
  "solomun-nye-2026-12-31",
  // Diciembre 2026: la de peor CTR del sitio (1,1 % en 1.491 impresiones, posición 5,8). Hoy se
  // busca más "solomun mar del plata" (~850 impresiones) que "solomun mute" (~520), así que
  // la ciudad va adelante y el venue se queda en el título, el h1 y la descripción.
  "solomun-2027-01-02"
]);

/** Google corta el título visible alrededor de los 60 caracteres. */
const TITLE_MAX = 60;

export function usesSearchIntentSeo(event: Pick<EventRecord, "slug">) {
  return EXPERIMENT_SLUGS.has(event.slug);
}

/**
 * Noche de Año Nuevo: la fecha arranca la noche del 31/12 (una de las 00:30 del 1/1 también
 * cuenta, por la misma corrección de noche que agrupa la agenda). Se busca "año nuevo", no
 * "NYE".
 */
export function isNewYearsEve(event: Pick<EventRecord, "starts_at">) {
  return getDayKeyIso(event.starts_at).endsWith("-12-31");
}

/** Artistas del lineup que el título nombra. Vacío en un festival ("ULTRA BUENOS AIRES"). */
function getNamedArtists(event: EventRecord) {
  const title = normalizeText(event.title);
  return getHeadliners(event).filter((artist) => title.includes(normalizeText(artist)));
}

/** El título es una marca de festival y no un show: no nombra a ningún artista del lineup. */
export function titleNamesNoArtist(event: EventRecord) {
  return getNamedArtists(event).length === 0;
}

/** "SOLOMUN", o "MASSANO y KEVIN DE VRIES". Es como se busca: por artista, no por el nombre de la fiesta. */
export function getArtistName(event: EventRecord) {
  // Solo los artistas que el título nombra. En un festival ("ULTRA BUENOS AIRES") el título no
  // nombra a nadie y se busca por el nombre del evento, no por el primero del lineup.
  const named = getNamedArtists(event);
  return named.length ? joinList(named) : event.title;
}

/** "SOLOMUN en Mendoza". La ciudad, no el venue: es la palabra de la búsqueda. */
export function getSearchLabel(event: EventRecord) {
  const city = getEventCity(event) || getEventPrimaryPlace(event);
  return city ? `${getArtistName(event)} en ${city}` : getArtistName(event);
}

/** "SOLOMUN en Mendoza · Año Nuevo 2026 | Entradas". Suma el venue al final solo si entra. */
export function buildSearchIntentTitle(event: EventRecord) {
  const year = getEventYear(event.starts_at);
  const occasion = isNewYearsEve(event) ? " · Año Nuevo" : "";
  const title = `${getSearchLabel(event)}${occasion} ${year} | Entradas`;
  const venue = event.venue_name?.trim();

  if (venue && !isNewYearsEve(event) && `${title} · ${venue}`.length <= TITLE_MAX) return `${title} · ${venue}`;
  return title;
}

/**
 * "Entradas para SOLOMUN en Mendoza: Año Nuevo 2026 en Teatro Griego Frank Romero Day, el
 * jueves 31 de diciembre a las 23:59. Link oficial de Bombo y mesas VIP." Empieza con la
 * búsqueda tal cual: Google la resalta en negrita, y es lo que decide el clic.
 */
export function buildSearchIntentDescription(event: EventRecord) {
  const venue = event.venue_name?.trim();

  // Fuera de Año Nuevo el venue sí se busca ("solomun mute"): va pegado al artista, y la
  // credencial RRPP + mesas VIP es lo que Bombo, con el precio, no puede ofrecer en su resultado.
  if (!isNewYearsEve(event)) {
    const city = getEventCity(event);
    return `Entradas para ${getArtistName(event)} en ${venue || city}${venue && city ? `, ${city}` : ""}: ${formatSeoDate(event.starts_at)} a las ${formatTime(event.starts_at)}. Link oficial de Bombo y mesas VIP por WhatsApp.`;
  }

  const occasion = isNewYearsEve(event) ? `: Año Nuevo ${getEventYear(event.starts_at)}` : "";
  const when = formatSeoDate(event.starts_at).replace(/ de \d{4}$/, "");

  return `Entradas para ${getSearchLabel(event)}${occasion}${venue ? ` en ${venue}` : ""}, el ${when} a las ${formatTime(event.starts_at)}. Link oficial de Bombo y mesas VIP.`;
}

/** Bajada del h1: "Año Nuevo en Mendoza". El venue va en la fila de lugar, justo debajo. */
export function buildSearchIntentPlaceLine(event: EventRecord) {
  const city = getEventCity(event) || getEventPrimaryPlace(event);
  if (!city) return [];
  const venue = event.venue_name?.trim();
  // Fuera de Año Nuevo, el h1 de siempre: "en Mute, Mar del Plata".
  if (!isNewYearsEve(event) && venue && venue !== city) return [`en ${venue}`, city];
  return [`${isNewYearsEve(event) ? "Año Nuevo " : ""}en ${city}`];
}

/** Primer párrafo: es el que Google usa de fragmento cuando no le sirve la descripción. */
export function buildSearchIntentAbout(event: EventRecord, { official }: { official: boolean }) {
  const venue = event.venue_name?.trim();
  const occasion = isNewYearsEve(event) ? `: Año Nuevo ${getEventYear(event.starts_at)}` : "";
  const intro = `${getSearchLabel(event)}${occasion}${venue ? ` en ${venue}` : ""}.`;
  const when = ` ${event.title} es el ${formatSeoDate(event.starts_at)}, con puertas a las ${formatTime(event.starts_at)}${event.genre ? `: una noche de ${event.genre}` : ""}.`;
  const close = official
    ? ` Somos RRPP oficial de ${venue}: acá tenés el link oficial de Bombo para comprar tus entradas.`
    : " Acá tenés la fecha, la ubicación y el link oficial de Bombo para comprar tus entradas.";

  return `${intro}${when}${close}`;
}

/**
 * Las dos preguntas "de búsqueda" que suma el FAQ de cualquier fecha vigente: dónde toca el
 * artista en la ciudad y, si es la noche del 31, dónde pasar Año Nuevo con él.
 */
export function buildSearchQuestions(event: EventRecord, { address }: { address: string }): EventFaqItem[] {
  const artist = getArtistName(event);
  const city = getEventCity(event);
  const venue = event.venue_name?.trim();
  // "¿Dónde toca ULTRA BUENOS AIRES…?" no es una pregunta: en festivales no se suma.
  // Antes comparaba `artist === event.title`, que también es cierto en "CAMELPHAT" o "MISS
  // MONIQUE" (título = artista): esas fechas se quedaban sin estas preguntas.
  if (!city || !venue || titleNamesNoArtist(event)) return [];

  const when = `el ${formatSeoDate(event.starts_at)}, con puertas a las ${formatTime(event.starts_at)}`;
  const items: EventFaqItem[] = [
    { question: `¿Dónde toca ${artist} en ${city}?`, answer: `En ${venue}${address ? ` (${address})` : ""}, ${when}.` }
  ];

  if (isNewYearsEve(event)) {
    items.push({
      question: `¿Dónde pasar Año Nuevo con ${artist}?`,
      answer: `En ${venue}, ${city}: ${event.title} es ${when}. Las entradas se compran desde esta página, con el link oficial de Bombo.`
    });
  }

  return items;
}

/**
 * Preguntas escritas como las búsquedas: "¿Dónde comprar entradas para SOLOMUN en Mendoza?"
 * ("solomun mendoza entradas"), "¿Dónde toca SOLOMUN en Mendoza?" (búsqueda literal de
 * octubre) y, en Año Nuevo, "¿Dónde pasar Año Nuevo con SOLOMUN?".
 */
export function buildSearchIntentFaq(
  event: EventRecord,
  {
    buyAnswer,
    address,
    artistItems
  }: {
    buyAnswer: string;
    address: string;
    artistItems: EventFaqItem[];
  }
): EventFaqItem[] {
  const artist = getArtistName(event);
  const city = getEventCity(event) || getEventPrimaryPlace(event) || getEventCountry(event);
  const venue = event.venue_name?.trim() || "venue a confirmar";
  const when = `el ${formatSeoDate(event.starts_at)}, con puertas a las ${formatTime(event.starts_at)}`;
  const where = `${venue}${address ? ` (${address})` : ""}`;

  const items: EventFaqItem[] = [
    { question: `¿Dónde comprar entradas para ${getSearchLabel(event)}?`, answer: buyAnswer },
    { question: `¿Dónde toca ${artist} en ${city}?`, answer: `En ${where}, ${when}.` }
  ];

  if (isNewYearsEve(event)) {
    items.push({
      question: `¿Dónde pasar Año Nuevo con ${artist}?`,
      answer: `En ${venue}, ${city}: ${event.title} es ${when}. Las entradas se compran desde esta página, con el link oficial de Bombo.`
    });
  }

  return [
    ...items,
    ...artistItems,
    {
      question: "¿ElectroTickets procesa el pago?",
      answer:
        "No. ElectroTickets es una agenda especializada que centraliza la información y te lleva al link oficial de compra. El pago y la emisión del ticket se completan en Bombo."
    },
    {
      question: "¿Puedo consultar por mesas VIP o cortesías?",
      answer:
        "Sí. Escribinos por WhatsApp y te pasamos disponibilidad y condiciones de mesas y cortesías para la fecha."
    }
  ];
}
