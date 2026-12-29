"use client";

import Link from "next/link";
import { UrgencyChip } from "@/components/chips";
import { FlyerFrame } from "@/components/flyer-image";
import { Icon } from "@/components/icons";
import { SoldOutStamp } from "@/components/sold-out-stamp";
import { eventParams, track, type CtaPlacement } from "@/lib/analytics";
import { getDateRail } from "@/lib/dates";
import { getEventCity, getSupportArtists } from "@/lib/event-seo";
import { buildWaitlistWhatsappMessage, whatsappUrlOrGroup } from "@/lib/whatsapp";
import type { EventRecord } from "@/types/event";

/**
 * Card de la pared de flyers — la card de fecha de desktop. Va siempre dentro de `.muro`.
 *
 * El flyer se ve **entero y a su medida**: la pared reparte el ancho según la proporción de cada
 * uno (`--ar`), así que una fila con un cuadrado, un 4:5 y una story queda con el mismo alto sin
 * recortar ni rellenar con bandas. Encima del flyer no va nada salvo el sello de agotado.
 *
 * Toda la card lleva al detalle y dispara `select_date`. El botón de comprar está en el detalle
 * y en la tira de la home. La agotada suma su salida por WhatsApp, por encima del link.
 */
export function GridCard({
  event,
  placement,
  priority = false
}: {
  event: EventRecord;
  placement: CtaPlacement;
  priority?: boolean;
}) {
  const rail = getDateRail(event.starts_at);
  const soldOut = Boolean(event.sold_out);
  const place = [event.venue_name, getEventCity(event)].filter(Boolean).join(" · ");
  const support = getSupportArtists(event);
  const ratio = Math.min(Math.max(event.flyer_ratio || 1.25, 0.7), 1.8);

  return (
    <article className="card-hov relative" style={{ "--ar": 1 / ratio } as React.CSSProperties}>
      {/* Debajo de 1024 la card está oculta: el `1px` final de `sizes` hace que el navegador
          pida la variante mínima en vez de un flyer grande invisible. */}
      <FlyerFrame
        src={event.flyer_url}
        alt={`Flyer de ${event.title}`}
        sizes="(min-width:1024px) 360px, 1px"
        ratio={event.flyer_ratio}
        fixedRatio={ratio}
        priority={priority}
        className="rounded-2xl"
        imageClassName={`card-flyer ${soldOut ? "grayscale" : ""}`}
      >
        {soldOut ? <SoldOutStamp size={ratio > 1.4 ? "sm" : "lg"} /> : null}
      </FlyerFrame>

      <p
        className={`mt-[14px] whitespace-nowrap font-mono text-[13px] font-bold uppercase leading-none tabular-nums tracking-[0.03em] ${
          soldOut ? "text-white/70" : "text-cta"
        }`}
      >
        {rail.weekday} {Number(rail.day)} {rail.month} · {rail.time}
      </p>

      <h3 className="mt-2 text-balance text-[18px] font-extrabold leading-[1.15] [overflow-wrap:anywhere]">
        <Link
          href={`/eventos/${event.slug}`}
          onClick={() => track("select_date", { ...eventParams(event), cta_placement: placement })}
          className="after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-white"
        >
          {/* El texto completo del link es lo que se busca: "Entradas para X en Mute, Mar del Plata". */}
          {soldOut ? null : <span className="sr-only">Entradas para </span>}
          {event.title}
          {place ? <span className="sr-only"> en {place.replace(" · ", ", ")}</span> : null}
        </Link>
      </h3>

      {place ? <p className="mt-1 text-[14px] font-medium leading-[1.35] text-white/75">{place}</p> : null}
      {support.length ? (
        <p className="mt-[3px] truncate text-[13.5px] leading-[1.35] text-white/65">con {support.join(" · ")}</p>
      ) : null}

      {soldOut ? (
        <a
          href={whatsappUrlOrGroup(buildWaitlistWhatsappMessage(event.title))}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("click_whatsapp", { wa_source: "soldout", event_slug: event.slug })}
          className="relative z-10 mt-1 inline-flex min-h-9 items-center gap-2 text-[13.5px] font-bold underline decoration-white/35 underline-offset-4 hover:decoration-white"
        >
          <Icon name="chat" size={15} />
          Avisame
        </a>
      ) : event.last_tickets ? (
        <p className="mt-[10px]">
          <UrgencyChip size="sm" />
        </p>
      ) : null}
    </article>
  );
}
