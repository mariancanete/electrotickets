import Link from "next/link";
import { CardCta, SoldOutWhatsappCta } from "@/components/cta";
import { FlyerFrame } from "@/components/flyer-image";
import { Icon } from "@/components/icons";
import { SoldOutStamp } from "@/components/sold-out-stamp";
import type { CtaPlacement } from "@/lib/analytics";
import { getDateRail } from "@/lib/dates";
import type { EventRecord } from "@/types/event";

/**
 * Card de grilla — la card de fecha de escritorio. Debajo de 1024 no se renderiza nunca: ahí
 * va la card horizontal de mobile, que no cambia con esta.
 *
 * El flyer es el único color de la card, así que va limpio: en un recuadro cuadrado fijo
 * (todas las cards de una fila miden lo mismo) y sin nada encima salvo el sello de agotado.
 * Antes llevaba encima un chip ultramar con la fecha y otro coral de urgencia: trece parches
 * azules tapando la gráfica, con la hora a 8,6px. Ahora la fecha abre el cuerpo en mono, con
 * mes, y "Últimas entradas" va pegado al botón, que es donde se decide.
 *
 * **Ninguna card queda sin acción**: la agotada muestra "Avisame por WhatsApp" en lugar del
 * CTA de compra, igual que en mobile.
 *
 * Toda la card lleva al detalle, sin anidar un link dentro de otro: el título estira su área
 * de clic sobre la card entera con un pseudo-elemento, y el CTA compacto se apoya por encima
 * para capturar su propio clic y disparar su propia medición.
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
  const lastTickets = Boolean(event.last_tickets) && !soldOut;
  const venue = [event.venue_name, event.city].filter(Boolean).join(" · ");

  // El lineup repetía el título ("SOLOMUN" debajo de "SOLOMUN"): solo se listan los que
  // acompañan al headliner.
  const title = event.title.toLocaleLowerCase("es");
  const support = (event.lineup?.filter(Boolean) ?? []).filter(
    (artist) => !title.includes(artist.trim().toLocaleLowerCase("es"))
  );

  return (
    <article
      // Sin opacidad general en agotada: el sello y el botón de WhatsApp tienen que leerse.
      className="card-hov t150 relative flex flex-col overflow-hidden rounded-card border border-white/[0.08] bg-surface"
    >
      {/* Recuadro cuadrado en todos los flyers: la mayoría llega 1:1, y los 4:5 o las stories
          se ven enteros con el mismo flyer difuminado a los costados. El zoom de hover va en
          el envoltorio de la imagen, no en el recuadro. Debajo de 1024 la card está oculta: el
          `1px` final de `sizes` hace que el navegador pida la variante mínima (~1 KB) en vez
          de un flyer de 1200px invisible. */}
      <FlyerFrame
        src={event.flyer_url}
        alt={`Flyer de ${event.title}`}
        sizes="(min-width:1440px) 320px, (min-width:1024px) 380px, 1px"
        ratio={event.flyer_ratio}
        fixedRatio={1}
        priority={priority}
        // Agotada en gris: sigue visible, pero el color queda para lo que se puede comprar.
        imageClassName={`card-flyer t150 ${soldOut ? "grayscale" : ""}`}
      >
        {soldOut ? <SoldOutStamp /> : null}
      </FlyerFrame>

      <div className="flex flex-1 flex-col p-4">
        <p className="font-mono text-[12px] font-medium leading-none tabular-nums text-white/[0.66]">
          {rail.weekday} {rail.day} {rail.month} · {rail.time}
        </p>

        <h3
          className={`mt-[10px] text-[18px] font-semibold leading-[1.1] tracking-[-0.02em] ${
            soldOut ? "text-white/[0.66]" : ""
          }`}
        >
          <Link href={`/eventos/${event.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {event.title}
          </Link>
        </h3>

        {venue ? (
          <p className="mt-2 flex items-center gap-[6px] text-[13px] leading-[1.2] text-white/[0.62]">
            <Icon name="pin" size={14} className="flex-none text-white/[0.46]" />
            <span className="truncate">{venue}</span>
          </p>
        ) : null}

        {support.length ? (
          <p className="mt-1 truncate text-[13px] leading-[1.4] text-white/[0.46]">con {support.join(" · ")}</p>
        ) : null}

        {!soldOut && event.genre ? (
          <p className="mt-1 text-[13px] leading-[1.4] text-white/[0.46]">{event.genre}</p>
        ) : null}

        <div className="relative z-10 mt-auto pt-4">
          {lastTickets ? (
            <p className="mb-3 flex items-center gap-[6px] text-[12.5px] font-semibold leading-none text-urgencia">
              <Icon name="flame" size={13} />
              Últimas entradas
            </p>
          ) : null}

          {soldOut ? (
            <SoldOutWhatsappCta event={event} source="soldout" compact />
          ) : (
            <CardCta event={event} placement={placement} />
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Card de fecha responsive: horizontal en mobile, de grilla en desktop.
 *
 * Existe para no repetir el par en cada pantalla. Las dos variantes se alternan por CSS, así
 * que en cada ancho hay exactamente una en el árbol de accesibilidad.
 */
export function ResponsiveDateCard({
  event,
  placement,
  priority = false,
  mobile
}: {
  event: EventRecord;
  placement: CtaPlacement;
  priority?: boolean;
  mobile: React.ReactNode;
}) {
  return (
    <>
      <div className="lg:hidden">{mobile}</div>
      <div className="hidden lg:block">
        <GridCard event={event} placement={placement} priority={priority} />
      </div>
    </>
  );
}
