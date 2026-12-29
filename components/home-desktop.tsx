import Link from "next/link";
import { FlyerStrip } from "@/components/flyer-strip";
import { Icon } from "@/components/icons";
import { MonthWall } from "@/components/month-wall";
import { WhatsappLink } from "@/components/whatsapp-link";
import { credentials } from "@/lib/credentials";
import type { EventRecord } from "@/types/event";

/** Cuántas fechas muestra la pared de la home, además de las de la tira. */
const PARED_HOME = 12;

/**
 * Home de desktop — **Cartelera**. Mismo contenido y mismo orden de ideas que la de mobile
 * (`HomeScreen`): titular, credencial, próximas fechas, agenda, cómo se compra y alertas.
 *
 * `stripEvents` es la selección del carrusel de mobile. La pared sigue con el resto en orden de
 * fecha, así que ninguna se repite ni se pierde.
 */
export function HomeDesktop({
  events,
  stripEvents,
  alertsHref
}: {
  events: EventRecord[];
  stripEvents: EventRecord[];
  alertsHref: string;
}) {
  const inStrip = new Set(stripEvents.map((event) => event.id));
  const wall = events.filter((event) => !inStrip.has(event.id)).slice(0, PARED_HOME);

  return (
    <div className="hidden lg:block">
      <div className="gutter flex flex-col items-start gap-4 pb-6 pt-3 xl:flex-row xl:items-end xl:justify-between xl:gap-10 xl:pb-7 xl:pt-5">
        <h1 className="titular-hero max-w-[15.5em] text-balance font-extrabold tracking-[-0.035em]">
          La electrónica en Argentina, con entrada oficial.
        </h1>
        <div className="flex flex-none gap-2 xl:pb-1">
          <span className="vidrio inline-flex h-9 items-center gap-[7px] rounded-full px-[14px] text-[13.5px] font-bold">
            <Icon name="shield" size={15} className="text-cta" />
            RRPP oficial de Bombo
          </span>
          {events.length ? (
            <span className="vidrio inline-flex h-9 items-center gap-[7px] rounded-full px-[14px] text-[13.5px] font-bold">
              <span className="font-mono text-cta">{events.length}</span>
              {events.length === 1 ? "fecha en agenda" : "fechas en agenda"}
            </span>
          ) : null}
        </div>
      </div>

      {stripEvents.length ? (
        <FlyerStrip
          events={stripEvents}
          featuredHref={events.some((event) => event.featured) ? "/destacados" : undefined}
        />
      ) : (
        <div className="gutter">
          <div className="flex flex-col items-center gap-3 rounded-block border border-dashed border-white/25 px-6 py-16 text-center">
            <Icon name="cal" size={24} className="text-white/70" />
            <h2 className="text-[26px] font-extrabold leading-[1.2] tracking-[-0.02em]">
              Todavía no hay fechas confirmadas
            </h2>
            <p className="text-[16px] text-white/75">Cuando entra una fecha, aparece acá primero.</p>
          </div>
        </div>
      )}

      {wall.length ? (
        <div className="gutter pt-16">
          <MonthWall events={wall} placement="home_agenda" />
        </div>
      ) : null}

      {events.length ? (
        <div className="gutter pt-12">
          <Link
            href="/eventos"
            className="btn-out t150 inline-flex h-[52px] items-center gap-[9px] rounded-full border border-white/30 px-7 text-[16px] font-extrabold"
          >
            {events.length === 1 ? "Ver la agenda" : `Ver las ${events.length} fechas`}
            <Icon name="arrow" size={18} />
          </Link>
        </div>
      ) : null}

      <div className="gutter pt-[72px]">
        <div className="grid grid-cols-[1.35fr_1fr] gap-8 border-t border-white/[0.14] pt-14 xl:gap-16">
          <section aria-labelledby="como-desktop">
            <h2 id="como-desktop" className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em]">
              Cómo comprás
            </h2>
            <ol className="mt-6 flex gap-6 text-[17px] font-bold leading-[1.3] xl:gap-12">
              <li className="flex items-center gap-[14px]">
                <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-white/10">
                  <Icon name="card" size={22} />
                </span>
                Comprás en Bombo
              </li>
              <li className="flex items-center gap-[14px]">
                <span className="grid h-12 w-12 flex-none place-items-center rounded-full bg-white/10">
                  <Icon name="ticket" size={22} />
                </span>
                QR en la app, y listo
              </li>
            </ol>
            {credentials.officialVenues.length ? (
              <p className="mt-7 text-[15px] leading-[1.45] text-white/75">
                RRPP oficial · {credentials.officialVenues.join(" · ")}
              </p>
            ) : null}
          </section>

          <section aria-labelledby="alertas-desktop">
            <h2 id="alertas-desktop" className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em]">
              Enterate antes
            </h2>
            <p className="mt-2 text-[16px] text-white/75">Avisamos por WhatsApp cuando sale una fecha nueva.</p>
            <WhatsappLink
              href={alertsHref}
              source="home_alerts"
              kind="group"
              className="btn-out t150 mt-[18px] inline-flex h-[52px] items-center gap-[9px] rounded-full border border-white/30 px-7 text-[16px] font-extrabold"
            >
              <Icon name="chat" size={18} />
              Recibir alertas
            </WhatsappLink>
          </section>
        </div>
      </div>
    </div>
  );
}
