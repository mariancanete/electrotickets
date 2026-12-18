import { formatDato, formatTime } from "@/lib/dates";
import {
  formatSeoDate,
  getEventArtists,
  getEventCity,
  getEventCountry,
  getEventYear,
  joinList
} from "@/lib/event-seo";
import { titleNamesNoArtist } from "@/lib/seo-search-intent";
import { normalizeText } from "@/lib/slugify";
import type { EventFaqItem, EventRecord } from "@/types/event";

/**
 * Festivales de varios días cargados como una fecha por día.
 *
 * Ultra Buenos Aires 2027 estaba cargado dos veces (2/4 y 3/4) con el mismo título y el mismo
 * link de Bombo: es un abono por los dos días. Google veía dos páginas casi iguales y repartía
 * entre ellas lo poco que posicionaban (posición 9-10 en "ultra argentina 2027"). Ahora:
 *
 * - **Mismo título + mismo link de Bombo = la misma edición.** La primera fecha es la página
 *   del festival; las demás redirigen a ella (301) y salen del sitemap.
 * - Si además el título no nombra a ningún artista del lineup (es una marca, no un show),
 *   la página se arma como festival: título con "Argentina", fechas de todos los días,
 *   lineup y preguntas como se busca ("ultra buenos aires 2027 line up").
 */

export type FestivalEdition = {
  /** La página que representa a la edición: la primera fecha. */
  primary: EventRecord;
  /** Todos los días, ordenados. */
  days: EventRecord[];
};

function sameEdition(a: EventRecord, b: EventRecord) {
  return (
    normalizeText(a.title) === normalizeText(b.title) &&
    Boolean(a.bombo_url?.trim()) &&
    a.bombo_url.trim() === b.bombo_url?.trim()
  );
}

/** La edición de varios días a la que pertenece la fecha, o `null` si es una fecha suelta. */
export function getFestivalEdition(event: EventRecord, upcoming: EventRecord[]): FestivalEdition | null {
  const days = [event, ...upcoming.filter((other) => other.id !== event.id && sameEdition(event, other))].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
  );
  if (days.length < 2) return null;
  return { primary: days[0], days };
}

/** Las fechas que no son la página principal de su edición: redirigen y no van al sitemap. */
export function getSecondaryEditionSlugs(upcoming: EventRecord[]) {
  const secondary = new Set<string>();
  for (const event of upcoming) {
    const edition = getFestivalEdition(event, upcoming);
    if (edition && edition.primary.id !== event.id) secondary.add(event.slug);
  }
  return secondary;
}

/** Un festival: el título es una marca ("ULTRA BUENOS AIRES"), no nombra a ningún artista. */
export function isFestival(event: EventRecord, edition: FestivalEdition | null) {
  return Boolean(edition) && titleNamesNoArtist(event);
}

/** Sin "TBA" ni repetidos: `getEventArtists` ya los saca. */
function getLineup(event: EventRecord) {
  return getEventArtists(event);
}

const dayFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  weekday: "long",
  day: "numeric"
});

const monthFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  month: "long"
});

/** "viernes 2 y sábado 3 de abril de 2027". */
export function formatEditionDays({ days }: FestivalEdition, { withYear = true }: { withYear?: boolean } = {}) {
  const parts = days.map((day) => dayFormatter.format(new Date(day.starts_at)).replace(",", ""));
  const last = days[days.length - 1];
  const sameMonth = days.every(
    (day) => monthFormatter.format(new Date(day.starts_at)) === monthFormatter.format(new Date(last.starts_at))
  );
  if (!sameMonth) return joinList(days.map((day) => formatSeoDate(day.starts_at)));
  const year = withYear ? ` de ${getEventYear(last.starts_at)}` : "";
  return `${joinList(parts)} de ${monthFormatter.format(new Date(last.starts_at))}${year}`;
}

/** "VIE 02.04 Y SÁB 03.04 · 16:00": el dato de fecha del h1 con todos los días. */
export function formatEditionDato({ days }: FestivalEdition) {
  const dates = days.map((day) => formatDato(day.starts_at).split(" · ")[0]);
  return `${joinList(dates).toUpperCase()} · ${formatTime(days[0].starts_at)}`;
}

/**
 * "ULTRA BUENOS AIRES 2027 · Argentina | Lineup y entradas". "ultra argentina 2027" fue el
 * 68 % de las impresiones de Ultra (diciembre 2026) y el título no decía "Argentina"; "line
 * up" es la otra búsqueda que crece cuando se anuncia el lineup.
 */
export function buildFestivalTitle(event: EventRecord) {
  const year = getEventYear(event.starts_at);
  const name = event.title.includes(year) ? event.title : `${event.title} ${year}`;
  const country = getEventCountry(event);
  const title = `${name} · ${country} | Lineup y entradas`;
  return title.length <= 60 ? title : `${name} | Lineup y entradas`;
}

export function buildFestivalDescription(event: EventRecord, edition: FestivalEdition) {
  const venue = event.venue_name?.trim();
  const city = getEventCity(event);
  const where = [venue, city].filter(Boolean).join(", ");
  const lineup = getLineup(event);
  const names = lineup.length ? ` Lineup: ${joinList([...lineup.slice(0, 2), ...(lineup.length > 2 ? ["más"] : [])])}.` : "";

  // Corta (Google corta cerca de los 160): días sin año (ya está en el nombre) y el venue
  // sin la ciudad, que suele estar en el nombre del festival.
  const description = `Entradas ${event.title} ${getEventYear(event.starts_at)}: ${formatEditionDays(edition, { withYear: false })}${venue ? ` en ${venue}` : where ? ` en ${where}` : ""}.${names} Abono ${edition.days.length} días, link oficial de Bombo.`;
  return description;
}

/** Texto de "Sobre la fecha" cuando el panel no tiene descripción propia. */
export function buildFestivalAbout(event: EventRecord, edition: FestivalEdition) {
  const venue = event.venue_name?.trim();
  const city = getEventCity(event);
  const where = [venue, city].filter(Boolean).join(", ");
  const lineup = getLineup(event);

  const intro = `${event.title} ${getEventYear(event.starts_at)} son ${edition.days.length} días de música electrónica${where ? ` en ${where}` : ""}: ${formatEditionDays(edition)}, con puertas a las ${formatTime(edition.days[0].starts_at)}.`;
  const names = lineup.length ? ` Lineup confirmado: ${joinList(lineup)}.` : " El lineup se publica acá en cuanto se confirma.";
  const buy = ` La entrada es un abono por los ${edition.days.length} días y se compra con el link oficial de Bombo desde esta página.`;

  return `${intro}${names}${buy}`;
}

export function buildFestivalFaq(
  event: EventRecord,
  edition: FestivalEdition,
  { buyAnswer, address }: { buyAnswer: string; address: string }
): EventFaqItem[] {
  const name = `${event.title} ${getEventYear(event.starts_at)}`;
  const venue = event.venue_name?.trim() || "venue a confirmar";
  const lineup = getLineup(event);
  const country = getEventCountry(event);
  const days = formatEditionDays(edition);

  const items: EventFaqItem[] = [
    { question: `¿Dónde comprar entradas para ${name}?`, answer: buyAnswer },
    {
      question: `¿Cuándo es ${name}?`,
      answer: `${name} es el ${days}, con puertas a las ${formatTime(edition.days[0].starts_at)}.`
    },
    {
      question: `¿Dónde es ${name}?`,
      answer: `En ${venue}${address ? ` (${address})` : ""}.`
    },
    {
      question: `¿Cuál es el lineup de ${name}?`,
      answer: lineup.length
        ? `Confirmados hasta ahora: ${joinList(lineup)}. Cuando se anuncian más artistas los sumamos acá.`
        : "Todavía no lo cargamos. En cuanto se confirme lo publicamos acá, y por WhatsApp te avisamos apenas salga."
    },
    {
      question: `¿La entrada de ${name} sirve para los ${edition.days.length} días?`,
      answer: `Sí. Es un abono por los ${edition.days.length} días (${days}) y se compra con el link oficial de Bombo desde esta página.`
    }
  ];

  // "ultra argentina 2027": cuando el festival lleva el nombre de la ciudad ("ULTRA BUENOS
  // AIRES"), también se lo busca por el país. Se arma cambiando la ciudad por el país.
  const city = getEventCity(event);
  const cityIndex = city ? event.title.toLowerCase().indexOf(city.toLowerCase()) : -1;
  if (cityIndex >= 0) {
    const byCountry = `${event.title.slice(0, cityIndex)}${country}${event.title.slice(cityIndex + city.length)}`.trim();
    items.splice(2, 0, {
      question: `¿Cuándo es ${byCountry} ${getEventYear(event.starts_at)}?`,
      answer: `${name}, la edición de ${country}, es el ${days} en ${venue}.`
    });
  }

  items.push(
    {
      question: "¿ElectroTickets procesa el pago?",
      answer:
        "No. ElectroTickets es una agenda especializada que centraliza la información y te lleva al link oficial de compra. El pago y la emisión del ticket se completan en Bombo."
    },
    {
      question: "¿Puedo consultar por mesas VIP o cortesías?",
      answer: "Sí. Escribinos por WhatsApp y te pasamos disponibilidad y condiciones."
    }
  );

  return items;
}
