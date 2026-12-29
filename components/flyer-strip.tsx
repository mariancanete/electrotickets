"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { UrgencyChip } from "@/components/chips";
import { BuyCta, SoldOutWhatsappCta } from "@/components/cta";
import { FlyerAmbience } from "@/components/flyer-ambience";
import { FlyerFrame } from "@/components/flyer-image";
import { Icon } from "@/components/icons";
import { SoldOutStamp } from "@/components/sold-out-stamp";
import { eventParams, track } from "@/lib/analytics";
import { getDateRail } from "@/lib/dates";
import { getEventCity, getSupportArtists } from "@/lib/event-seo";
import type { EventRecord } from "@/types/event";

/**
 * Tira de próximas fechas de la home de desktop.
 *
 * Todos los flyers comparten el alto y conservan su proporción. El elegido se abre con sus datos
 * y el botón de compra pegados al costado, y tiñe el fondo de la página. Se elige con clic, con
 * las flechas de abajo o con las del teclado; la tira también scrollea con el trackpad.
 *
 * Los datos de las cerradas ya están en el HTML, ocultos hasta que se abren (como un panel de tabs).
 */
export function FlyerStrip({ events, featuredHref }: { events: EventRecord[]; featuredHref?: string }) {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  /** Al abrir un flyer, su botón se reemplaza por un link: hay que llevar el foco ahí. */
  const refocus = useRef(false);
  const last = events.length - 1;

  function open(index: number, focus = false) {
    if (index < 0 || index > last || index === active) return;
    refocus.current = focus;
    setPrevious(active);
    setActive(index);
  }

  useEffect(() => {
    const list = strip.current;
    const item = list?.children[active] as HTMLElement | undefined;
    if (previous === null || !list || !item) return;

    const gutter = parseFloat(getComputedStyle(list).paddingLeft);
    list.scrollTo({ left: item.offsetLeft - list.offsetLeft - gutter, behavior: "instant" });
    if (refocus.current) item.querySelector("a")?.focus({ preventScroll: true });
  }, [active, previous]);

  return (
    <section aria-label="Próximas fechas">
      <FlyerAmbience
        src={events[active].flyer_url}
        previous={previous === null ? null : events[previous].flyer_url}
      />

      <ul
        ref={strip}
        className="tira"
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          open(active + (event.key === "ArrowRight" ? 1 : -1), true);
        }}
      >
        {events.map((event, index) => {
          const isOpen = index === active;
          const soldOut = Boolean(event.sold_out);
          const ratio = Math.min(Math.max(event.flyer_ratio || 1.25, 0.7), 1.8);
          const rail = getDateRail(event.starts_at);
          const date = `${rail.weekday} ${Number(rail.day)} ${rail.month} · ${rail.time}`;
          const flyer = (
            <FlyerFrame
              src={event.flyer_url}
              alt={isOpen ? `Flyer de ${event.title}` : ""}
              sizes="(min-width:1024px) 560px, 1px"
              ratio={event.flyer_ratio}
              fixedRatio={ratio}
              priority={index === 0}
              className="h-full"
              imageClassName={soldOut ? "grayscale" : ""}
            >
              {soldOut ? <SoldOutStamp /> : null}
            </FlyerFrame>
          );

          const support = getSupportArtists(event);
          const description = event.description?.trim();
          const place = [event.venue_name, getEventCity(event)].filter(Boolean).join(" · ");
          const href = `/eventos/${event.slug}`;
          const trackDetail = () =>
            track("select_date", { ...eventParams(event), cta_placement: "home_destacadas" });

          return (
            <li key={event.id} aria-current={isOpen || undefined}>
              {isOpen ? (
                <Link href={href} onClick={trackDetail} className="tira-flyer">
                  {flyer}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => open(index, true)}
                  aria-label={`Mostrar ${event.title}, ${date}`}
                  className="tira-flyer tira-cerrado"
                >
                  {flyer}
                </button>
              )}
              <div className="tira-datos" hidden={!isOpen}>
                {event.last_tickets && !soldOut ? (
                  <span className="mb-4">
                    <UrgencyChip size="md" />
                  </span>
                ) : null}
                <p
                  className={`font-mono text-[13px] font-bold uppercase leading-none tabular-nums tracking-[0.05em] ${
                    soldOut ? "text-white/75" : "text-cta"
                  }`}
                >
                  {date}
                </p>
                <h2 className="tira-titulo mt-[14px] line-clamp-3 max-w-full text-balance text-[34px] font-extrabold leading-none tracking-[-0.03em] [overflow-wrap:anywhere] xl:text-[40px]">
                  {event.title}
                </h2>
                {place ? <p className="mt-3 text-[16px] font-bold leading-[1.4]">{place}</p> : null}
                {/* Lo que no entra en el alto disponible se cae solo: el botón nunca se corta. */}
                <div className="tira-extra">
                  {support.length ? (
                    <p className="line-clamp-2 pt-2 text-[14.5px] leading-[1.45] text-white/75">
                      con {support.join(" · ")}
                    </p>
                  ) : null}
                  {description ? (
                    <p className="line-clamp-3 pt-3 text-[14.5px] leading-[1.5] text-white/75">{description}</p>
                  ) : null}
                </div>

                <div className="mt-auto grid w-full gap-1 pt-4">
                  {!isOpen ? null : soldOut ? (
                    <SoldOutWhatsappCta event={event} source="soldout" />
                  ) : (
                    <BuyCta event={event} placement="home_destacado" />
                  )}
                  <Link
                    href={href}
                    onClick={trackDetail}
                    className="flex h-11 items-center justify-center gap-2 text-[15px] font-bold underline-offset-4 hover:underline"
                  >
                    Ver la fecha
                    <Icon name="arrow" size={17} />
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="gutter flex items-center justify-between pt-3">
        <p aria-live="polite" className="text-[14px] font-semibold text-white/75">
          {active + 1} de {events.length} {events.length === 1 ? "próxima fecha" : "próximas fechas"}
        </p>
        <div className="flex items-center gap-2">
          {featuredHref ? (
            <Link
              href={featuredHref}
              className="mr-4 flex h-11 items-center text-[15px] font-bold underline-offset-4 hover:underline"
            >
              Ver fechas destacadas
            </Link>
          ) : null}
          <button
            type="button"
            onClick={() => open(active - 1)}
            disabled={active === 0}
            aria-label="Fecha anterior"
            className="btn-out t150 grid h-11 w-11 place-items-center rounded-full border border-white/30 disabled:pointer-events-none disabled:opacity-35"
          >
            <Icon name="back" size={18} />
          </button>
          <button
            type="button"
            onClick={() => open(active + 1)}
            disabled={active === last}
            aria-label="Fecha siguiente"
            className="btn-out t150 grid h-11 w-11 place-items-center rounded-full border border-white/30 disabled:pointer-events-none disabled:opacity-35"
          >
            <Icon name="arrow" size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
