"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Wordmark } from "@/components/app-header";
import { Icon, type IconName } from "@/components/icons";

const destinos: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  // `/index` es como llega la home cuando se prerenderiza.
  { href: "/", label: "Inicio", icon: "home", match: (p) => p === "/" || p === "/index" },
  {
    href: "/eventos",
    label: "Agenda",
    icon: "cal",
    match: (p) => ["/eventos", "/destacados", "/artistas", "/venues"].some((base) => p.startsWith(base))
  },
  { href: "/mis-entradas", label: "Mis entradas", icon: "ticket", match: (p) => p.startsWith("/mis-entradas") },
  { href: "/preguntas-frecuentes", label: "Ayuda", icon: "chat", match: (p) => p.startsWith("/preguntas-frecuentes") }
];

/**
 * Header de desktop — 88px, a partir de 1024px. Es la barra de vidrio de mobile llevada arriba:
 * mismos íconos y misma selección en blanco. Debajo de 1024 está `BottomNav`, nunca los dos.
 *
 * `sticky` y no `fixed`: ocupa su lugar en el flujo y ninguna pantalla compensa su alto. El velo
 * de `.header-desktop` aparece al scrollear, para que el logo se lea sobre los flyers.
 */
export function DesktopHeader() {
  const pathname = usePathname() || "/";
  const router = useRouter();

  // En Buscar el campo es el de la pantalla: dos en la misma vista sería uno de más.
  const enBuscar = pathname.startsWith("/buscar");

  return (
    <header className="header-desktop gutter-lg sticky top-0 z-50 hidden h-[88px] flex-none grid-cols-[1fr_auto_1fr] items-center gap-5 lg:grid">
      <Link href="/" aria-label="ElectroTickets, inicio" className="justify-self-start">
        <Wordmark size="md" />
      </Link>

      <nav aria-label="Navegación principal" className="vidrio-barra flex rounded-full p-[5px]">
        {destinos.map((destino) => {
          const activo = destino.match(pathname);

          return (
            <Link
              key={destino.href}
              href={destino.href}
              aria-current={activo ? "page" : undefined}
              className={`nav-link t150 flex h-[42px] items-center gap-2 whitespace-nowrap rounded-full px-[11px] text-[14.5px] font-bold leading-none xl:px-[17px] ${
                activo ? "bg-white/[0.16] text-white" : "text-white/80"
              }`}
            >
              <Icon name={destino.icon} size={17} />
              {destino.label}
            </Link>
          );
        })}
      </nav>

      {enBuscar ? null : (
        <search className="justify-self-end">
          {/* Con `action` y `name`, buscar funciona también antes de que cargue el JS. */}
          <form
            action="/buscar"
            method="get"
            onSubmit={(event) => {
              event.preventDefault();
              const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
              router.push(q ? `/buscar?q=${encodeURIComponent(q)}` : "/buscar");
            }}
            className="vidrio-barra t150 flex h-11 w-[190px] items-center gap-[9px] rounded-full px-4 focus-within:!border-white xl:w-[240px]"
          >
            <Icon name="search" size={16} />
            <input
              type="search"
              name="q"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Buscar artista o club"
              placeholder="Artista o club"
              className="w-full min-w-0 bg-transparent text-[14px] font-semibold outline-none placeholder:text-white/65"
            />
          </form>
        </search>
      )}
    </header>
  );
}
