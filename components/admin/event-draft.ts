import type { EventRecord } from "@/types/event";

const TIME_ZONE = "America/Argentina/Buenos_Aires";

/** Argentina no cambia de hora: el offset es fijo todo el año. */
const OFFSET = "-03:00";
const OFFSET_MS = 3 * 60 * 60 * 1000;

/** Un evento está en un solo estado de venta. En la base son dos columnas booleanas. */
export type SaleState = "on_sale" | "last_tickets" | "sold_out";

export const saleStates: { value: SaleState; label: string }[] = [
  { value: "on_sale", label: "En venta" },
  { value: "last_tickets", label: "Últimas entradas" },
  { value: "sold_out", label: "Sold Out" }
];

export type EventDraft = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  flyer_url: string;
  lineup: string;
  venue_name: string;
  venue_address: string;
  city: string;
  province: string;
  map_url: string;
  starts_at: string;
  /** No se editan acá, pero la API los pisa si no viajan: se devuelven tal como llegaron. */
  end_at: string | null;
  sort_order: number;
  price_label: string;
  genre: string;
  video_url: string;
  bombo_url: string;
  sale: SaleState;
  featured: boolean;
  published: boolean;
};

export const emptyDraft: EventDraft = {
  title: "",
  slug: "",
  description: "",
  flyer_url: "",
  lineup: "",
  venue_name: "",
  venue_address: "",
  city: "CABA",
  province: "Buenos Aires",
  map_url: "",
  starts_at: "",
  end_at: null,
  sort_order: 0,
  price_label: "",
  genre: "",
  video_url: "",
  bombo_url: "",
  sale: "on_sale",
  featured: false,
  published: true
};

export function saleStateOf(event: Pick<EventRecord, "sold_out" | "last_tickets">): SaleState {
  if (event.sold_out) return "sold_out";
  return event.last_tickets ? "last_tickets" : "on_sale";
}

export function toDraft(event: EventRecord): EventDraft {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description || "",
    flyer_url: event.flyer_url || "",
    lineup: event.lineup?.join("\n") || "",
    venue_name: event.venue_name || "",
    venue_address: event.venue_address || "",
    city: event.city || "CABA",
    province: event.province || "Buenos Aires",
    map_url: event.map_url || "",
    starts_at: toLocalInput(event.starts_at),
    end_at: event.end_at,
    sort_order: event.sort_order || 0,
    price_label: event.price_label || "",
    genre: event.genre || "",
    video_url: event.video_url || "",
    bombo_url: event.bombo_url,
    sale: saleStateOf(event),
    featured: event.featured,
    published: event.published
  };
}

export function toPayload({ sale, ...draft }: EventDraft, flyerUrl: string) {
  return {
    ...draft,
    flyer_url: flyerUrl,
    starts_at: fromLocalInput(draft.starts_at),
    lineup: splitLineup(draft.lineup),
    last_tickets: sale === "last_tickets",
    sold_out: sale === "sold_out"
  };
}

export function splitLineup(value: string) {
  return value
    .split(/\n|,/)
    .map((artist) => artist.trim())
    .filter(Boolean);
}

/**
 * La hora del campo es siempre la de Argentina, sin importar la zona del dispositivo: es la
 * misma que muestran la lista y la web.
 */
function toLocalInput(value: string) {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? "" : new Date(time - OFFSET_MS).toISOString().slice(0, 16);
}

export function fromLocalInput(value: string) {
  const date = new Date(`${value}${OFFSET}`);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function part(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: TIME_ZONE, ...options }).format(date).replace(".", "");
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Fecha partida para la grilla, la tabla y el filtro por mes. */
export function describeDate(value: string) {
  const date = new Date(value);
  const day = part(date, { day: "numeric" });
  const month = part(date, { month: "long" });
  const monthShort = month.slice(0, 3);
  const year = part(date, { year: "numeric" });
  const weekday = capitalize(part(date, { weekday: "short" }));

  return {
    day,
    monthShort,
    weekday,
    time: part(date, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    monthKey: `${year}-${part(date, { month: "2-digit" })}`,
    monthLabel: capitalize(month),
    monthTitle: `${capitalize(month)} ${year}`,
    full: `${weekday} ${day} ${monthShort} ${year}`
  };
}
