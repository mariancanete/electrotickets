import type { Metadata } from "next";
import Link from "next/link";
import { AgendaClock } from "@/components/agenda-clock";
import { notFound } from "next/navigation";
import { ScreenHeader } from "@/components/app-header";
import { BottomNav, NavSpacer } from "@/components/bottom-nav";
import { InfoBlock } from "@/components/chips";
import { WhatsappGroupButton } from "@/components/cta";
import { DateCard } from "@/components/date-card";
import { DesktopFooter } from "@/components/desktop-footer";
import { DesktopHeader } from "@/components/desktop-header";
import { GridCard } from "@/components/grid-card";
import { Icon } from "@/components/icons";
import { credentials } from "@/lib/credentials";
import { formatDato, formatTime } from "@/lib/dates";
import { formatShortSeoDate, getEventCityLine, getEventYear, getHeadliners, joinList } from "@/lib/event-seo";
import { getNextStart } from "@/lib/events";
import { serializeJsonLd } from "@/lib/json-ld";
import { absoluteUrl } from "@/lib/site";
import { normalizeText } from "@/lib/slugify";
import { getUpcomingVenues, getVenueBySlug, type Venue } from "@/lib/venues";
import type { EventFaqItem, EventRecord } from "@/types/event";

// Una hora; los cambios del panel se publican al instante (ver `revalidatePublicPages`).
export const revalidate = 3600;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const venues = await getUpcomingVenues();
  return venues.map((venue) => ({ slug: venue.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const venue = await getVenueBySlug(slug);

  if (!venue) return { title: "Venue no encontrado" };

  const title = buildVenueTitle(venue);
  const description = buildVenueDescription(venue);
  const canonicalUrl = absoluteUrl(`/venues/${venue.slug}`);
  const flyer = venue.upcoming.find((event) => event.flyer_url)?.flyer_url;
  const image = absoluteUrl(flyer || "/og-logo");

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      siteName: "ElectroTickets",
      type: "website",
      url: canonicalUrl,
      images: [{ url: image, alt: `Fechas en ${venue.name}` }]
    },
    twitter: { card: "summary_large_image", title, description, images: [image] }
  };
}

/**
 * Página de venue: todas las fechas de un lugar en una URL que no vence.
 *
 * Apunta a "mute mar del plata 2027", "fechas mute 2027", "mute enero 2027", "entradas mute
 * 2027", y reparte autoridad entre todas las fechas del lugar: cada detalle enlaza acá y esta
 * página enlaza a cada detalle. Nunca devuelve 404 mientras el venue tenga alguna fecha
 * publicada.
 */
export default async function VenuePage({ params }: PageProps) {
  const { slug } = await params;
  const venue = await getVenueBySlug(slug);

  if (!venue) notFound();

  const { name, upcoming, past } = venue;
  const city = getVenueCity(venue);
  const faqItems = buildVenueFaq(venue);
  const pageUrl = absoluteUrl(`/venues/${venue.slug}`);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer }
    }))
  };

  // Solo URLs, como en la página de artista: cada fecha declara su `MusicEvent` en su página.
  const listJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Fechas en ${name}${city ? `, ${city}` : ""}`,
    url: pageUrl,
    itemListElement: upcoming.map((event, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/eventos/${event.slug}`),
      name: event.title
    }))
  };

  return (
    <>
      <AgendaClock nextStart={getNextStart(upcoming)} />
      <DesktopHeader />
      <main className="app-shell flex min-h-screen flex-col pt-2 lg:pt-0">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }} />
        {upcoming.length ? (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(listJsonLd) }} />
        ) : null}

        <ScreenHeader title={city ? `${name}, ${city}` : name} backHref="/eventos" />

        <div className="gutter flex-none">
          <p className="dato-seccion">
            {upcoming.length
              ? `${upcoming.length} ${upcoming.length === 1 ? "fecha" : "fechas"} · ${getMonths(upcoming)}`
              : "Sin fechas anunciadas"}
          </p>
          <p className="mt-3 max-w-[640px] text-[14px] leading-[1.65] text-white/[0.62] lg:text-[15px]">
            {buildVenueIntro(venue)}
          </p>
        </div>

        {upcoming.length ? (
          <section className="gutter flex-none pt-6 lg:pt-8">
            <h2 className="dato-seccion">Próximas fechas</h2>
            <div className="mt-3 flex flex-col gap-3 lg:hidden">
              {upcoming.map((event, index) => (
                <DateCard key={event.id} event={event} placement="venue_card" railBottom="month" priority={index === 0} />
              ))}
            </div>
            <div className="muro mt-5 hidden">
              {upcoming.map((event, index) => (
                <GridCard key={event.id} event={event} placement="venue_card" priority={index === 0} />
              ))}
            </div>
          </section>
        ) : (
          <section className="gutter flex-none pt-6 lg:max-w-[704px] lg:pt-8">
            <InfoBlock icon="bell">
              Todavía no hay fechas anunciadas en {name}. Sumate al grupo y te avisamos apenas salgan las entradas.
              <WhatsappGroupButton source="venue_page" className="mt-3" />
            </InfoBlock>
            <Link
              href="/eventos"
              className="btn-out t150 mt-3 flex h-12 items-center justify-center rounded-full border border-white/40 text-[14px] font-bold text-white"
            >
              Ver todas las fechas
            </Link>
          </section>
        )}

        {past.length ? (
          <section className="gutter flex-none pt-7 lg:max-w-[704px] lg:pt-9">
            <h2 className="dato-seccion">Fechas anteriores</h2>
            <ul className="mt-3 flex flex-col gap-2">
              {past.map((event) => (
                <li key={event.id}>
                  <Link
                    href={`/eventos/${event.slug}`}
                    className="acc-hov t150 flex items-center gap-3 rounded-card border border-white/10 bg-surface px-[15px] py-[13px]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold leading-[1.25]">{event.title}</span>
                      <span className="mt-1 block font-mono text-[11px] font-bold uppercase leading-none tracking-[0.05em] text-white/50">
                        {formatDato(event.starts_at).split(" · ")[0]}.{getEventYear(event.starts_at).slice(2)}
                      </span>
                    </span>
                    <span className="flex-none text-white/40">
                      <Icon name="arrow" size={18} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="gutter flex-none pt-7 lg:pt-9">
          <h2 className="text-[18px] font-bold leading-none tracking-[-0.02em] lg:text-[20px]">Preguntas frecuentes</h2>
          <div className="mt-3 flex max-w-[640px] flex-col gap-2">
            {faqItems.map((item) => (
              <details key={item.question} className="acc-hov t150 rounded-card border border-white/10 bg-surface p-[14px]">
                <summary className="cursor-pointer text-[14px] font-bold leading-[1.3]">{item.question}</summary>
                <p className="mt-[10px] text-[13px] leading-[1.6] text-white/[0.62]">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <div className="pb-6 lg:pb-[46px]" />
        <NavSpacer />
      </main>
      <DesktopFooter />
      <BottomNav />
    </>
  );
}

/** "Mar del Plata": la ciudad de la fecha más próxima (o la última). */
function getVenueCity({ upcoming, past }: Venue) {
  const reference = upcoming[0] || past[0];
  return reference ? getEventCityLine(reference) : "";
}

const monthFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  month: "long",
  year: "numeric"
});

/** "enero 2027", o "diciembre 2026 y enero 2027". Se busca "mute enero 2027". */
function getMonths(events: EventRecord[]) {
  const months = Array.from(new Set(events.map((event) => monthFormatter.format(new Date(event.starts_at)).replace(" de ", " "))));
  return joinList(months);
}

/** "2027", o "2026 y 2027". */
function getYears(events: EventRecord[]) {
  return joinList(Array.from(new Set(events.map((event) => getEventYear(event.starts_at)))));
}

/** "SOLOMUN", "MASSANO y KEVIN DE VRIES". */
function getArtistLabel(event: EventRecord) {
  const headliners = getHeadliners(event);
  return headliners.length ? joinList(headliners) : event.title;
}

/** "Mute Mar del Plata 2027: fechas y entradas". Sin coma: así se escribe en el buscador. */
function buildVenueTitle(venue: Venue) {
  const city = getVenueCity(venue);
  const years = venue.upcoming.length ? ` ${getYears(venue.upcoming)}` : "";
  return `${venue.name}${city ? ` ${city}` : ""}${years}: fechas y entradas`;
}

function buildVenueDescription(venue: Venue) {
  const city = getVenueCity(venue);
  const where = `${venue.name}${city ? `, ${city}` : ""}`;

  if (!venue.upcoming.length) {
    return `Fechas de ${where}: sumate al grupo de WhatsApp de ElectroTickets y te avisamos apenas salgan las entradas.`;
  }

  const shown = venue.upcoming.slice(0, 3).map((event) => getArtistLabel(event));
  const rest = venue.upcoming.length - shown.length;
  if (rest > 0) shown.push(`${rest} ${rest === 1 ? "fecha" : "fechas"} más`);
  return `Fechas en ${where} (${getMonths(venue.upcoming)}): ${joinList(shown)}. Link oficial de Bombo y mesas VIP.`;
}

function buildVenueIntro(venue: Venue) {
  const city = getVenueCity(venue);
  const where = `${venue.name}${city ? `, ${city}` : ""}`;
  const official = isOfficialVenue(venue.name)
    ? ` Somos RRPP oficial de ${venue.name}: desde cada fecha accedés al link oficial de Bombo para comprar tus entradas, y por WhatsApp te pasamos disponibilidad de mesas VIP.`
    : " Desde cada fecha accedés al link oficial de Bombo para comprar tus entradas.";

  if (!venue.upcoming.length) {
    return `Todavía no hay fechas anunciadas en ${where}.${official}`;
  }

  const list = venue.upcoming.map((event) => `${getArtistLabel(event)} (${formatShortSeoDate(event.starts_at).replace(/ de \d{4}$/, "")})`);
  return `Agenda de ${where} para ${getMonths(venue.upcoming)}: ${joinList(list)}.${official}`;
}

function buildVenueFaq(venue: Venue): EventFaqItem[] {
  const city = getVenueCity(venue);
  const where = `${venue.name}${city ? `, ${city}` : ""}`;
  const address = venue.upcoming.find((event) => event.venue_address)?.venue_address || venue.past.find((event) => event.venue_address)?.venue_address;
  const items: EventFaqItem[] = [];

  if (venue.upcoming.length) {
    items.push({
      question: `¿Qué fechas hay en ${venue.name} en ${getMonths(venue.upcoming)}?`,
      answer: `${joinList(
        venue.upcoming.map(
          (event) => `${getArtistLabel(event)} el ${formatShortSeoDate(event.starts_at).replace(/ de \d{4}$/, "")} a las ${formatTime(event.starts_at)}`
        )
      )}.`
    });
  }

  items.push({
    question: `¿Dónde comprar entradas para ${venue.name}?`,
    answer: venue.upcoming.length
      ? `En la página de cada fecha de ElectroTickets: tocá "Comprar en Bombo" y te abrimos el link oficial del evento. El precio, la disponibilidad y el pago se completan en Bombo.${isOfficialVenue(venue.name) ? ` Somos RRPP oficial de ${venue.name}.` : ""}`
      : "Cuando salga una fecha nueva, las entradas van a estar en ElectroTickets con el link oficial de Bombo. Sumate al grupo de WhatsApp para enterarte primero."
  });

  if (address) {
    items.push({ question: `¿Dónde queda ${venue.name}?`, answer: `${where}: ${address}.` });
  }

  items.push({
    question: `¿Puedo reservar mesa VIP en ${venue.name}?`,
    answer: "Sí. Escribinos por WhatsApp desde la fecha que te interese y te pasamos disponibilidad y condiciones de mesas y cortesías."
  });

  return items;
}

/** "Mandarine Park" cuenta como "Mandarine": `credentials` guarda el nombre corto del venue. */
function isOfficialVenue(venue: string) {
  const normalized = normalizeText(venue);
  return credentials.officialVenues.some((official) => {
    const name = normalizeText(official);
    return normalized === name || normalized.startsWith(`${name} `);
  });
}
