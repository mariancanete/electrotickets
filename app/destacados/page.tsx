import type { Metadata } from "next";
import Link from "next/link";
import { AgendaClock } from "@/components/agenda-clock";
import { ScreenHeader } from "@/components/app-header";
import { BottomNav, NavSpacer } from "@/components/bottom-nav";
import { DateCard } from "@/components/date-card";
import { getNextStart, getUpcomingPublishedEvents } from "@/lib/events";
import { DesktopFooter } from "@/components/desktop-footer";
import { MonthWall } from "@/components/month-wall";
import { DesktopHeader } from "@/components/desktop-header";

// Una hora; los cambios del panel se publican al instante (ver `revalidatePublicPages`).
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Eventos destacados de música electrónica",
  description: "Explorá eventos destacados de electrónica en Argentina y comprá desde links oficiales."
};

/**
 * `/destacados` no es una de las 9 pantallas del rediseño, pero es una URL indexada, así que
 * se conserva con su metadata intacta. Lo único que cambia es que pasa a usar la card de
 * fecha del sistema: antes montaba `EventBrowser`, que ahora es la pantalla Buscar completa
 * —con su header, su campo y su nav— y no tenía sentido acá.
 */
export default async function FeaturedEventsPage() {
  const events = await getUpcomingPublishedEvents();
  const featuredEvents = events.filter((event) => event.featured);

  return (
    <>
      <AgendaClock nextStart={getNextStart(events)} />
      <DesktopHeader />
      <main className="flex min-h-screen flex-col pt-2">
        <ScreenHeader title="Destacados" backHref="/" />

        <div className="gutter">
          <MonthWall events={featuredEvents} placement="featured_list" priorityFirst />
        </div>

        <div className={`flex flex-col gap-3 px-[18px] ${featuredEvents.length ? "lg:hidden" : "gutter lg:w-full lg:max-w-[760px]"}`}>
          {featuredEvents.length ? (
            featuredEvents.map((event, index) => (
              <DateCard key={event.id} event={event} placement="listado_card" priority={index === 0} />
            ))
          ) : (
            <div className="rounded-block border border-dashed border-white/20 p-6 text-center">
              <h2 className="text-[20px] font-bold leading-[1.2] tracking-[-0.025em]">
                No hay fechas destacadas ahora
              </h2>
              <Link
                href="/eventos"
                className="mt-4 flex h-12 items-center justify-center rounded-full border border-white/40 text-[14px] font-bold text-white"
              >
                Ver todos los eventos
              </Link>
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
