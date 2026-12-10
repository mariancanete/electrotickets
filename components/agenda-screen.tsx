"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { NavSpacer } from "@/components/bottom-nav";
import { Chip, UrgencyChip } from "@/components/chips";
import { BuyCta, SoldOutWhatsappCta } from "@/components/cta";
import { DateCard } from "@/components/date-card";
import { FlyerFrame } from "@/components/flyer-image";
import { GridCard } from "@/components/grid-card";
import { WhatsappIconButton } from "@/components/cta";
import { Icon } from "@/components/icons";
import { SoldOutStamp } from "@/components/sold-out-stamp";
import { track } from "@/lib/analytics";
import { formatDato, getDateRail } from "@/lib/dates";
import { buildPriceWhatsappMessage, whatsappUrlOrGroup } from "@/lib/whatsapp";
import type { EventRecord } from "@/types/event";

export type DayTile = {
  key: string;
  weekday: string;
  day: string;
  count: number;
};

/**
 * Pantalla 01 (Home / descubrimiento) y pantalla 05 (estado vacío).
 *
 * Son la misma ruta y comparten el header de marca: el vacío **no es un error**, es la misma
 * agenda cuando todavía no hay fechas cargadas para el finde. Por eso conserva la marca
 * intacta, ofrece siempre una fecha confirmada y una forma de que le avisemos, en lugar de
 * mostrar un cartel de "no hay nada".
 */
export function AgendaScreen({
  days,
  eventsByDay,
  emptyRange,
  nextEvents,
  featuredEvents,
  hasMoreFeatured,
  alertsHref
}: {
  days: DayTile[];
  eventsByDay: Record<string, EventRecord[]>;
  emptyRange: string;
  nextEvents: EventRecord[];
  /** Fechas `featured` que quedan fuera del finde. Ver `app/page.tsx`. */
  featuredEvents: EventRecord[];
  hasMoreFeatured: boolean;
  alertsHref: string;
}) {
  // Arranca en el primer día con fechas: abrir en un día vacío desperdicia la pantalla que
  // más tráfico recibe.
  const firstWithEvents = days.find((day) => day.count > 0) ?? days[0];
  const [activeKey, setActiveKey] = useState(firstWithEvents?.key ?? "");

  const activeEvents = eventsByDay[activeKey] ?? [];
  const hasWeekend = days.some((day) => day.count > 0);

  // La fecha destacada es la marcada como `featured` del día activo; si no hay ninguna, la
  // primera del día. Nunca una fecha agotada: destacar algo que no se puede comprar gasta el
  // mejor espacio de la app.
  const featured =
    activeEvents.find((event) => event.featured && !event.sold_out) ??
    activeEvents.find((event) => !event.sold_out) ??
    activeEvents[0] ??
    null;
  const rest = activeEvents.filter((event) => event.id !== featured?.id);
  const activeDay = days.find((day) => day.key === activeKey);

  return (
    <div className="app-shell flex min-h-screen flex-col">
      <AppHeader
        title={
          <>
            Qué suena
            <br />
            este finde
          </>
        }
        showAlerts={hasWeekend}
        showCredential={hasWeekend}
        // En desktop el selector viaja adentro del campo ultramar, a la derecha del titular.
        // Con el finde vacío, en su lugar va el aviso con las alertas: tres tiles en "—" al
        // costado del titular no decían nada, y el aviso abajo partía el primer pantallazo en
        // tres bloques sueltos.
        aside={
          hasWeekend ? (
            <DaySelector days={days} activeKey={activeKey} onSelect={setActiveKey} variant="desktop" />
          ) : (
            <EmptyWeekendPanel range={emptyRange} alertsHref={alertsHref} />
          )
        }
      />

      {hasWeekend ? (
        <div className="flex flex-1 flex-col">
          <DaySelector days={days} activeKey={activeKey} onSelect={setActiveKey} />

          {featured ? <FeaturedDate event={featured} /> : null}

          {rest.length ? (
            <>
              {/* Mobile: el día activo como título. Desktop: encabezado mono con el rango del
                  finde, porque la grilla ya no es "el día activo" sino todo lo que queda. */}
              <div className="gutter flex flex-none items-baseline justify-between pt-5 lg:hidden">
                <h2 className="text-[17px] font-bold leading-none tracking-[-0.02em]">
                  {activeDay ? `${dayName(activeDay.weekday)} ${activeDay.day}` : "Más fechas"}
                </h2>
                {/* Va en blanco y no en chartreuse: lleva al listado, no a comprar. */}
                <Link href="/eventos" className="font-mono text-[11px] font-bold uppercase text-white/70">
                  Ver las {activeEvents.length}
                </Link>
              </div>

              <div className="gutter hidden flex-none pt-14 lg:block">
                <DesktopSectionHead title="También este finde" count={rest.length} href="/eventos" linkLabel="Ver toda la agenda" />
              </div>

              <div className="gutter flex flex-col gap-[11px] pt-3 lg:hidden">
                {rest.map((event) => (
                  <AgendaRow key={event.id} event={event} />
                ))}
              </div>

              <div className="grilla-cards gutter hidden pt-6">
                {soldOutLast(rest).map((event) => (
                  <GridCard key={event.id} event={event} placement="listado_card" />
                ))}
              </div>
            </>
          ) : null}

          <FeaturedSection events={featuredEvents} hasMore={hasMoreFeatured} />

          <NavSpacer />
        </div>
      ) : (
        <EmptyWeekend
          range={emptyRange}
          nextEvents={nextEvents}
          featured={<FeaturedSection events={featuredEvents} hasMore={hasMoreFeatured} embedded />}
          alertsHref={alertsHref}
        />
      )}
    </div>
  );
}

/**
 * Selector de tres días.
 *
 * El día activo usa **blanco sobre ink**, nunca chartreuse: seleccionar un día no es comprar,
 * y si el selector se pintara del color de compra el usuario dejaría de poder leer el
 * chartreuse como señal.
 */
function DaySelector({
  days,
  activeKey,
  onSelect,
  variant = "mobile"
}: {
  days: DayTile[];
  activeKey: string;
  onSelect: (key: string) => void;
  /**
   * `desktop` es el que va adentro del campo ultramar del hero: tiles de 112px sobre un
   * fondo que ya es azul, así que el inactivo se dibuja con borde claro en vez de con la
   * superficie oscura de las cards.
   */
  variant?: "mobile" | "desktop";
}) {
  const desktop = variant === "desktop";

  return (
    <div
      className={
        desktop ? "flex flex-none gap-3" : "gutter grid flex-none grid-cols-3 gap-[9px] pt-4 lg:hidden"
      }
    >
      {days.map((day) => {
        const empty = day.count === 0;
        // Un día sin fechas nunca se dibuja como activo: en el finde vacío los tres tiles
        // quedan en "—" y ninguno se enciende, que es lo que dice el estado.
        const active = day.key === activeKey && !empty;

        return (
          <button
            key={day.key}
            type="button"
            onClick={() => {
              if (empty) return;
              onSelect(day.key);
              track("select_day", { day: day.key, results: day.count });
            }}
            aria-pressed={active}
            disabled={empty}
            className={`t150 text-center ${
              desktop ? "w-28 rounded-2xl px-[6px] py-4" : "rounded-[14px] px-1 py-[11px]"
            } ${
              active
                ? "bg-white text-ink"
                : desktop
                  ? "border border-white/[0.28] bg-ink/[0.28] text-white"
                  : "border border-white/10 bg-surface"
            } ${empty ? (desktop ? "opacity-60" : "opacity-50") : ""}`}
          >
            <span
              className={`block font-mono font-bold uppercase leading-none tracking-[0.18em] ${
                desktop ? "text-[11px]" : "text-[10px]"
              } ${active ? "" : desktop ? "text-white/75" : "text-white/50"}`}
            >
              {day.weekday}
            </span>
            <span
              className={`block font-mono font-extrabold leading-none tabular-nums ${
                desktop ? "mt-2 text-[34px]" : "mt-[5px] text-[25px]"
              } ${active ? "" : desktop ? "" : "text-white/85"}`}
            >
              {day.day}
            </span>
            <span
              className={`block leading-none ${desktop ? "mt-[9px] text-[12px]" : "mt-[6px] text-[11px]"} ${
                active ? "font-bold" : desktop ? "font-semibold text-white/70" : "text-white/50"
              }`}
            >
              {empty ? "—" : day.count === 1 ? "1 fecha" : `${day.count} fechas`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Fecha destacada.
 *
 * Es el único CTA primario de la pantalla y tiene que quedar visible sin scroll en los dos
 * anchos de referencia: **390×844 en mobile y 1280×800 en desktop**. Por eso en mobile el
 * flyer va al costado de los datos y no a lo ancho; en desktop la fecha pasa a dos columnas,
 * que es lo que permite que el flyer crezca a 400px sin empujar el botón abajo del pliegue.
 */
function FeaturedDate({ event }: { event: EventRecord }) {
  const lineup = event.lineup?.filter(Boolean) ?? [];
  const venue = [event.venue_name, event.city].filter(Boolean).join(" · ");
  const soldOut = Boolean(event.sold_out);
  const lastTickets = Boolean(event.last_tickets) && !soldOut;

  /**
   * Grilla de tres piezas: flyer, datos y CTA.
   *
   * - **Mobile**: flyer de 128px a la izquierda, a su medida y entero, con los datos al lado;
   *   el CTA va debajo a todo el ancho. Antes el flyer iba a lo ancho en una caja de ~354×206
   *   y había que elegir entre cortarlo o dejarle bandas; a lo ancho y a su medida (4:5 son
   *   442px de alto) empujaba el botón de compra abajo del pliegue.
   * - **Desktop** (`.destacada` fija las columnas): flyer a la izquierda ocupando las dos
   *   filas; datos arriba y CTA abajo a la derecha, alineado al pie del flyer como antes.
   */
  return (
    <div className="gutter flex-none pt-[18px] lg:pt-8">
      <div className="destacada grid grid-cols-[128px_minmax(0,1fr)] gap-x-3 gap-y-[14px] overflow-hidden rounded-block border border-white/10 bg-surface p-3 lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
        <Link href={`/eventos/${event.slug}`} className="block self-start lg:row-span-2">
          <FlyerFrame
            src={event.flyer_url}
            alt={`Flyer de ${event.title}`}
            sizes="(min-width:1440px) 460px, (min-width:1024px) 400px, 128px"
            ratio={event.flyer_ratio}
            maxRatio={1.5}
            // En desktop el CTA va alineado al pie del flyer: con tope 4:5 nunca baja más
            // que antes, y sigue arriba del pliegue a 1280×800.
            maxRatioDesktop={1.25}
            priority
            className="rounded-[12px] lg:rounded-block lg:border lg:border-white/10"
          >
            {soldOut ? (
              <>
                {/* A 128px un sello no se lee: en mobile va la banda al pie. */}
                <div className="lg:hidden">
                  <SoldOutStamp size="sm" />
                </div>
                <div className="hidden lg:block">
                  <SoldOutStamp size="xl" />
                </div>
              </>
            ) : null}
          </FlyerFrame>
        </Link>

        <div className="flex min-w-0 flex-col lg:col-start-2 lg:row-start-1 lg:py-[6px]">
          {/* Últimas entradas va arriba de todo, fuera del flyer: no tapa la gráfica y es lo
              primero que se lee de la fecha. */}
          {lastTickets ? (
            <span className="mb-[10px] self-start lg:mb-[18px]">
              <UrgencyChip size="md" />
            </span>
          ) : null}

          {/* La fecha en mono chartreuse es el dato firma del sistema tipográfico. */}
          <p className="font-mono text-[12px] font-bold uppercase leading-none tracking-[0.05em] text-cta lg:text-[12.5px]">
            {formatDato(event.starts_at)}
          </p>
          <h2 className="display mt-2 text-[24px] leading-[0.98] tracking-[-0.035em] lg:mt-4 lg:text-[52px] lg:leading-[0.94]">
            {event.title}
          </h2>
          {venue ? (
            <p className="mt-2 flex items-center gap-[6px] text-[12.5px] leading-[1.2] text-white/60 lg:mt-[18px] lg:gap-2 lg:text-[15px]">
              <Icon name="pin" size={13} className="flex-none lg:hidden" />
              <Icon name="pin" size={16} className="hidden flex-none lg:block" />
              <span className="line-clamp-2 lg:truncate">{venue}</span>
            </p>
          ) : null}
          {lineup.length ? (
            <p className="mt-[6px] line-clamp-2 text-[12px] leading-[1.4] text-white/45 lg:hidden">
              {lineup.join(" · ")}
            </p>
          ) : null}

          {/* En desktop hay lugar para la descripción cargada desde el admin; si la fecha no
              la tiene, cae al lineup para no dejar el bloque mudo. */}
          <p className="mt-[6px] hidden max-w-[520px] text-[14.5px] leading-[1.6] text-white/55 lg:mt-[14px] lg:block">
            {event.description?.trim() || lineup.join(" · ")}
          </p>

          {event.genre ? (
            <div className="mt-3 hidden gap-2 lg:mt-[18px] lg:flex">
              <Chip size="sm" className="!border-white/[0.16] !text-white/60">
                {event.genre}
              </Chip>
            </div>
          ) : null}
        </div>

        <div className="col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-2 lg:self-end lg:pt-7">
          {soldOut ? (
            <div className="lg:max-w-[520px]">
              <SoldOutWhatsappCta event={event} source="soldout" />
            </div>
          ) : (
            <div className="flex gap-3 lg:max-w-[520px]">
              <BuyCta event={event} placement="home_destacado" className="!h-[52px] flex-1 lg:!h-14" />
              <WhatsappIconButton
                href={whatsappUrlOrGroup(buildPriceWhatsappMessage(event.title))}
                source="event_price"
                eventSlug={event.slug}
                className="hidden lg:grid"
              />
            </div>
          )}

          {/* La expectativa va antes del clic: descubrir que la compra termina afuera después
              de tocar es donde se pierde la gente. En mobile esta línea vive en el detalle. */}
          <p className="mt-3 hidden items-center gap-2 text-[12.5px] leading-none text-white/45 lg:flex">
            <Icon name="shield" size={14} />
            Link oficial · precio y lotes actualizados en Bombo
          </p>
        </div>
      </div>
    </div>
  );
}

/** Fila compacta del día activo: el riel tramado con la hora reemplaza al flyer. */
function AgendaRow({ event }: { event: EventRecord }) {
  const rail = getDateRail(event.starts_at);
  const lineup = event.lineup?.filter(Boolean) ?? [];
  const venue = [event.venue_name, event.city].filter(Boolean).join(" · ");
  const [hour, minute] = rail.time.split(":");

  return (
    <Link
      href={`/eventos/${event.slug}`}
      onClick={() => track("select_date", { event_slug: event.slug, cta_placement: "home_agenda" })}
      className={`flex items-center gap-[11px] ${event.sold_out ? "opacity-55" : ""}`}
    >
      <span className="trama-fuerte flex h-[58px] w-[58px] flex-none flex-col items-center justify-center rounded-xl font-mono">
        <span className="text-[19px] font-extrabold leading-none tabular-nums">{hour}</span>
        <span className="mt-[3px] text-[8px] font-bold leading-none tracking-[0.14em]">:{minute}</span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-bold leading-[1.1] tracking-[-0.02em]">{event.title}</span>
        {venue ? <span className="mt-[5px] block truncate text-[12px] leading-none text-white/55">{venue}</span> : null}
        {lineup.length ? (
          <span className="mt-1 block truncate text-[11.5px] leading-none text-white/40">{lineup.join(" · ")}</span>
        ) : null}
        {/* La fila no tenía ninguna señal de urgencia: una fecha por agotarse se veía igual
            que cualquier otra. */}
        {event.last_tickets && !event.sold_out ? (
          <span className="mt-[9px] flex">
            <UrgencyChip size="sm" />
          </span>
        ) : null}
      </span>

      {event.sold_out ? (
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full border border-white/10 bg-surface-alt text-white/[0.34]">
          <Icon name="x" size={15} />
        </span>
      ) : (
        <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-cta text-ink">
          <Icon name="arrow" size={17} />
        </span>
      )}
    </Link>
  );
}

/**
 * Pantalla 05 — el finde sin fechas.
 *
 * Nunca es un callejón: adelanta las próximas fechas confirmadas con su CTA y ofrece la
 * alerta. El único chartreuse de la pantalla es el CTA de esas fechas; "Activar alertas" va
 * delineado porque no lleva a comprar.
 *
 * En desktop pasa a dos columnas: el punteado y la próxima fecha a la izquierda, y el bloque
 * de alertas como columna lateral que **nunca se estira a ancho completo**. Es lo que evita
 * que una pantalla sin contenido se vea como una pantalla rota.
 */
function EmptyWeekend({
  range,
  nextEvents,
  featured,
  alertsHref
}: {
  range: string;
  nextEvents: EventRecord[];
  featured: React.ReactNode;
  alertsHref: string;
}) {
  return (
    // En desktop el aviso y las alertas ya están en el hero (`EmptyWeekendPanel`): acá quedan
    // solo las fechas, a todo el ancho. Antes iban en una columna de 920px con el bloque de
    // alertas al costado, y debajo de él quedaban casi 5.000px de columna vacía.
    <div className="gutter flex flex-1 flex-col gap-[14px] pt-4 lg:gap-0 lg:pt-0">
      <div className="contents">
        <div className="flex flex-none flex-col items-center gap-[11px] rounded-block border border-dashed border-white/20 p-5 text-center lg:hidden">
          <span className="flex items-center gap-2 text-white/45">
            <Icon name="cal" size={16} />
            <span className="font-mono text-[11px] font-bold uppercase leading-none tracking-[0.16em] lg:text-[12px]">
              {range}
            </span>
          </span>
          <h2 className="text-[22px] font-bold leading-[1.15] tracking-[-0.025em] lg:text-[30px]">
            Todavía no hay fechas confirmadas
          </h2>
          <p className="text-[13.5px] leading-[1.55] text-white/55 lg:max-w-[460px] lg:text-[15px] lg:leading-[1.6]">
            Publicamos los jueves. Cuando entra algo, aparece acá primero.
          </p>
        </div>

        {nextEvents.length ? (
          <>
            <p className="dato-seccion flex-none lg:hidden">Lo próximo confirmado</p>
            <div className="hidden flex-none pt-14 lg:block">
              <DesktopSectionHead title="Lo próximo confirmado" count={nextEvents.length} href="/eventos" linkLabel="Ver toda la agenda" />
            </div>
            <div className="flex-none">
              <div className="flex flex-col gap-3 lg:hidden">
                {nextEvents.map((event) => (
                  <DateCard
                    key={event.id}
                    event={event}
                    placement="vacio_proxima"
                    showFlyer={false}
                    railBottom="month"
                  />
                ))}
              </div>
              {/* En desktop, una sola fila a todo el ancho (5 columnas a 1440). Las agotadas van
                  al final, como en el carrusel de mobile: el primer lugar es para lo que se
                  puede comprar. */}
              <div className="grilla-proximas hidden pt-6">
                {soldOutLast(nextEvents).map((event) => (
                  <GridCard key={event.id} event={event} placement="vacio_proxima" />
                ))}
              </div>
            </div>
          </>
        ) : null}

        {featured}
      </div>

      <div className="trama flex flex-none flex-col gap-3 rounded-block p-4 lg:hidden">
        <div className="flex items-start gap-[11px]">
          <span className="grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] bg-ink/35 text-white">
            <Icon name="bell" size={20} />
          </span>
          <span>
            <span className="block text-[17px] font-bold leading-[1.15] tracking-[-0.02em] lg:text-[19px]">
              ¿Te aviso apenas confirme?
            </span>
            <span className="mt-[6px] block text-[12.5px] leading-[1.5] text-white/80 lg:text-[13.5px]">
              Nuevas fechas, preventas y últimas entradas. Solo lo importante.
            </span>
          </span>
        </div>
        <a
          href={alertsHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("click_whatsapp_group", { wa_source: "home_alerts" })}
          className="btn-out t150 flex h-12 items-center justify-center gap-2 rounded-full border border-white/40 text-white"
        >
          <Icon name="bell" size={16} />
          <span className="text-[14px] font-bold leading-none">Activar alertas</span>
        </a>
      </div>

      <NavSpacer />
    </div>
  );
}

/**
 * Fechas destacadas fuera del finde.
 *
 * Son las que el dueño marca como `featured` en el admin: las fechas grandes que se venden
 * con semanas de anticipación. Sin esta sección no aparecían en la home hasta su propio
 * finde. Además, el link desde la home es el enlace interno más fuerte del sitio, y es lo
 * que ayuda a que Google rastree y posicione antes esas URLs.
 *
 * Usa la misma card que el resto de la agenda. En mobile el riel muestra el mes en lugar de
 * la hora: a dos o tres semanas, el mes ubica más que el horario.
 */
function FeaturedSection({
  events,
  hasMore,
  embedded = false
}: {
  events: EventRecord[];
  hasMore: boolean;
  /** Dentro del estado vacío ya hay gutter y ritmo vertical: no se agregan de nuevo. */
  embedded?: boolean;
}) {
  if (!events.length) return null;

  return (
    <section
      aria-labelledby="destacadas-titulo"
      className={embedded ? "flex flex-none flex-col lg:pt-14" : "gutter flex flex-none flex-col pt-6 lg:pt-14"}
    >
      <div className="flex items-center gap-[14px] lg:hidden">
        <h2 id="destacadas-titulo" className="dato-seccion">
          Fechas destacadas
        </h2>
        <span className="h-px flex-1 bg-white/10" />
        {hasMore ? (
          // Blanco y no chartreuse: lleva a un listado, no a comprar.
          <Link href="/destacados" className="font-mono text-[11px] font-bold uppercase text-white/70">
            Ver todas
          </Link>
        ) : null}
      </div>

      <div className="hidden lg:block">
        <DesktopSectionHead
          title="Fechas destacadas"
          count={events.length}
          href={hasMore ? "/destacados" : undefined}
          linkLabel="Ver todas las destacadas"
        />
      </div>

      <div className="mt-3 flex flex-col gap-3 lg:hidden">
        {events.map((event) => (
          <DateCard key={event.id} event={event} placement="home_destacadas" railBottom="month" />
        ))}
      </div>

      <div className="grilla-cards hidden pt-6">
        {soldOutLast(events).map((event) => (
          <GridCard key={event.id} event={event} placement="home_destacadas" />
        ))}
      </div>
    </section>
  );
}

function dayName(weekday: string) {
  const names: Record<string, string> = {
    VIE: "Viernes",
    SÁB: "Sábado",
    SAB: "Sábado",
    DOM: "Domingo"
  };
  return names[weekday] ?? weekday;
}

/**
 * Aviso del finde vacío, dentro del hero de desktop (a la derecha del titular).
 *
 * Junta lo que antes eran dos bloques separados debajo del hero —el punteado "Todavía no hay
 * fechas" y la tarjeta ultramar de alertas—, así que el primer pantallazo cuenta una sola
 * cosa. El botón va en blanco y no en chartreuse: activar alertas no es comprar.
 */
function EmptyWeekendPanel({ range, alertsHref }: { range: string; alertsHref: string }) {
  return (
    <div className="w-[440px] rounded-block bg-ink p-7 xl:w-[480px]">
      <p className="flex items-center gap-2 font-mono text-[12px] font-medium uppercase leading-none text-white/[0.46]">
        <Icon name="cal" size={14} />
        {range}
      </p>
      <h2 className="mt-3 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em]">
        Todavía no hay fechas confirmadas para este finde
      </h2>
      <p className="mt-3 text-[15px] leading-[1.55] text-white/[0.66]">
        Publicamos los jueves. Activá las alertas y te avisamos por WhatsApp apenas entra una fecha, una
        preventa o las últimas entradas.
      </p>
      <a
        href={alertsHref}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("click_whatsapp_group", { wa_source: "home_alerts" })}
        className="t150 mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-white text-ink hover:bg-white/90"
      >
        <Icon name="bell" size={16} />
        <span className="text-[15px] font-semibold leading-none">Activar alertas por WhatsApp</span>
      </a>
    </div>
  );
}

/**
 * Encabezado de sección de desktop: título en sentence case, cantidad en mono y el link al
 * listado. Reemplaza a las etiquetas mono en mayúsculas espaciadas, que en mobile siguen.
 */
function DesktopSectionHead({
  title,
  count,
  href,
  linkLabel
}: {
  title: string;
  count: number;
  href?: string;
  linkLabel: string;
}) {
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="text-[24px] font-semibold leading-none tracking-[-0.02em]">{title}</h2>
      <span className="font-mono text-[12px] leading-none tabular-nums text-white/[0.46]">
        {count === 1 ? "1 fecha" : `${count} fechas`}
      </span>
      <span className="h-px flex-1 self-center bg-white/[0.08]" />
      {href ? (
        // Blanco y no chartreuse: lleva a un listado, no a comprar.
        <Link
          href={href}
          className="t150 flex items-center gap-[6px] text-[14px] font-medium leading-none text-white/[0.66] hover:text-white"
        >
          {linkLabel}
          <Icon name="arrow" size={14} />
        </Link>
      ) : null}
    </div>
  );
}

/** Mismo orden, con las agotadas al final. Solo lo usan las grillas de desktop. */
function soldOutLast(events: EventRecord[]) {
  return [...events.filter((event) => !event.sold_out), ...events.filter((event) => event.sold_out)];
}
