import type { Metadata } from "next";
import Link from "next/link";
import { AgendaClock } from "@/components/agenda-clock";
import { ScreenHeader } from "@/components/app-header";
import { BottomNav, NavSpacer } from "@/components/bottom-nav";
import { Chip } from "@/components/chips";
import { DateCard } from "@/components/date-card";
import { DesktopHeader } from "@/components/desktop-header";
import { DesktopFooter } from "@/components/desktop-footer";
import { FilterBar } from "@/components/filter-bar";
import { FlyerAmbience } from "@/components/flyer-ambience";
import { Icon } from "@/components/icons";
import { MonthWall } from "@/components/month-wall";
import { formatDayHeading } from "@/lib/dates";
import { getNextStart, getUpcomingPublishedEvents } from "@/lib/events";
import {
  applyFilters,
  countActiveFilters,
  filtersToParams,
  getDias,
  getGenres,
  getMeses,
  getZones,
  parseFilters,
  WEEKEND
} from "@/lib/filters";
import { groupByDay } from "@/lib/weekend";

// Una hora; los cambios del panel se publican al instante (ver `revalidatePublicPages`).
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Eventos de música electrónica",
  description: "Explorá fiestas techno, house, melodic techno y eventos electrónicos en Argentina."
};

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Pantalla 02 — listado de eventos.
 *
 * Las fechas se agrupan por noche con un encabezado en mono y su contador. En mobile los
 * filtros son una barra de chips que lleva a Buscar; en desktop las fechas son una pared de
 * flyers por mes con los filtros en una fila. Los filtros llegan por la URL en los dos
 * anchos, así que un listado filtrado se comparte tal cual.
 */
export default async function EventsPage({ searchParams }: PageProps) {
  const events = await getUpcomingPublishedEvents();
  const filters = parseFilters(await searchParams);
  const visible = applyFilters(events, filters);
  const activeCount = countActiveFilters(filters);

  const groups = Array.from(groupByDay(visible).entries());
  const searchHref = `/buscar${filtersToParams(filters).toString() ? `?${filtersToParams(filters)}` : ""}`;

  // Las opciones de filtro salen del catálogo completo, no del filtrado: si salieran del
  // resultado, aplicar un filtro haría desaparecer todos los demás y no habría forma de
  // cambiar de idea sin limpiar.
  const options = { meses: getMeses(events), dias: getDias(events), generos: getGenres(events), zonas: getZones(events) };

  return (
    <>
      <AgendaClock nextStart={getNextStart(events)} />
      <DesktopHeader />
      <main className="app-shell flex min-h-screen flex-col pt-2 lg:pt-0">
        {/* Mobile: cabecera con volver. Desktop: título grande, contador y filtros. */}
        <div className="lg:hidden">
          <ScreenHeader title="Todas las fechas" backHref="/" />
        </div>

        <div className="gutter hidden flex-none pt-7 lg:block">
          <FlyerAmbience src={visible[0]?.flyer_url ?? null} />
          <h1 className="text-[52px] font-extrabold leading-none tracking-[-0.035em]">Todas las fechas</h1>
          <p className="mb-6 mt-3 text-[15px] font-medium leading-none text-white/75">
            {visible.length} {visible.length === 1 ? "fecha publicada" : "fechas publicadas"}
          </p>
          <FilterBar options={options} filters={filters} />
        </div>

        {/* Barra de filtros de mobile. En desktop la reemplaza `FilterBar`. */}
        <div className="chips-scroll gutter flex flex-none gap-2 border-b border-white/[0.08] pb-[14px] lg:hidden">
          <Link href={searchHref} className="flex-none">
            <Chip active>
              <Icon name="sliders" size={14} />
              {activeCount ? `Filtros · ${activeCount}` : "Filtros"}
            </Chip>
          </Link>
          {filters.cuando === WEEKEND ? <Chip className="flex-none">Este finde</Chip> : null}
          {filters.genero ? <Chip className="flex-none">{filters.genero}</Chip> : null}
          {filters.zona ? <Chip className="flex-none">{filters.zona}</Chip> : null}
        </div>

        <div className="gutter pt-[14px] lg:pt-14">
          <MonthWall events={visible} placement="listado_card" priorityFirst />

          {groups.length ? (
            <div className="flex flex-col gap-3 lg:hidden">
              {groups.map(([key, dayEvents], groupIndex) => (
                <section key={key} className="flex flex-col gap-3">
                  <div className="flex items-center gap-[10px]">
                    <h2 className="dato-seccion">{formatDayHeading(dayEvents[0].starts_at)}</h2>
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="font-mono text-[11px] font-bold leading-none text-white/55">
                      {dayEvents.length}
                    </span>
                  </div>

                  {/* Una fecha agotada se muestra atenuada con el botón deshabilitado; nunca se
                      oculta: si desapareciera, el usuario la seguiría buscando. */}
                  {/* Prioridad alta solo para la primera fecha de la primera noche: es la única
                      que puede ser el LCP. Antes iba una por noche (y por variante) y el listado
                      precargaba decenas de flyers que competían entre sí. */}
                  <div className="flex flex-col gap-3">
                    {dayEvents.map((event, index) => (
                      <DateCard
                        key={event.id}
                        event={event}
                        placement="listado_card"
                        priority={groupIndex === 0 && index === 0}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-[14px] pt-4 lg:pt-0">
              <div className="rounded-block border border-dashed border-white/20 p-6 text-center lg:mx-auto lg:max-w-[640px] lg:p-9">
                <h2 className="text-[20px] font-bold leading-[1.2] tracking-[-0.025em] lg:text-[26px]">
                  No hay fechas con esos filtros
                </h2>
                <p className="mt-2 text-[13.5px] leading-[1.55] text-white/55 lg:text-[15px]">
                  Probá con otro género o mirá la agenda completa.
                </p>
                <Link
                  href="/eventos"
                  className="btn-out t150 mt-4 flex h-12 items-center justify-center rounded-full border border-white/40 text-[14px] font-bold text-white lg:mx-auto lg:w-[260px]"
                >
                  Ver todos los eventos
                </Link>
              </div>
            </div>
          )}
        </div>

        <NavSpacer />
      </main>
      <DesktopFooter />
      <BottomNav />
    </>
  );
}
