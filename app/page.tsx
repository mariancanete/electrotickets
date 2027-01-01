import type { Metadata } from "next";
import { AgendaClock } from "@/components/agenda-clock";
import { HomeDesktop } from "@/components/home-desktop";
import { HomeScreen } from "@/components/home-screen";
import { BottomNav } from "@/components/bottom-nav";
import { getNextStart, getUpcomingPublishedEvents } from "@/lib/events";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { buildAlertsWhatsappMessage, whatsappUrlOrGroup } from "@/lib/whatsapp";
import { DesktopFooter } from "@/components/desktop-footer";
import { DesktopHeader } from "@/components/desktop-header";

// Una hora; los cambios del panel se publican al instante (ver `revalidatePublicPages`).
export const revalidate = 3600;

/** Tope de próximas fechas: carrusel en mobile, tira en desktop. */
const CARRUSEL_HOME = 8;

const homeTitle = "ElectroTickets · Tickets de electrónica en Argentina";
const homeImage = absoluteUrl("/og-logo");

export const metadata: Metadata = {
  title: homeTitle,
  description: siteConfig.description,
  alternates: { canonical: siteConfig.url },
  openGraph: {
    title: homeTitle,
    description: siteConfig.description,
    url: siteConfig.url,
    siteName: siteConfig.name,
    type: "website",
    images: [{ url: homeImage, width: 1200, height: 630, alt: "ElectroTickets" }]
  }
};

export default async function HomePage() {
  const events = await getUpcomingPublishedEvents();

  // Próximas fechas: primero las que el dueño marcó como destacadas, después lo más
  // cercano. Las agotadas van al final: siguen visibles, pero no ocupan la primera card.
  const carouselEvents = [...events.filter((event) => event.featured), ...events.filter((event) => !event.featured)]
    .slice(0, CARRUSEL_HOME)
    .sort((a, b) => Number(Boolean(a.sold_out)) - Number(Boolean(b.sold_out)));
  const alertsHref = whatsappUrlOrGroup(buildAlertsWhatsappMessage());

  // Dos homes, una por ancho, y **nunca las dos a la vez**: se alternan con `display`, así que en
  // cada ancho hay una sola en pantalla y en el árbol de accesibilidad.
  return (
    <>
      <AgendaClock nextStart={getNextStart(events)} />
      <DesktopHeader />
      <main>
        <HomeScreen events={events} carouselEvents={carouselEvents} activeCount={events.length} alertsHref={alertsHref} />
        <HomeDesktop events={events} stripEvents={carouselEvents} alertsHref={alertsHref} />
        <DesktopFooter />
      </main>
      <BottomNav />
    </>
  );
}
