import Link from "next/link";

/**
 * Pie de desktop. Mobile ya tiene el suyo dentro de la home (`home-screen.tsx`), con el mismo
 * texto y los mismos links; en desktop no había ninguno, así que la página terminaba sin la
 * aclaración de que la compra se hace en Bombo y sin camino a Quiénes somos o Contacto, que
 * son justo los que buscan confianza antes de comprar.
 */
export function DesktopFooter() {
  return (
    <footer className="gutter mt-[72px] hidden items-center justify-between gap-6 border-t border-white/[0.08] pb-12 pt-8 lg:flex">
      <p className="text-[14px] leading-[1.5] text-white/[0.66]">
        ElectroTickets es RRPP oficial de Bombo. La compra y el pago se hacen en Bombo.
      </p>
      <nav aria-label="Ayuda" className="flex flex-none gap-6 text-[14px] font-medium">
        <Link href="/preguntas-frecuentes" className="t150 text-white/[0.66] hover:text-white">
          Preguntas frecuentes
        </Link>
        <Link href="/quienes-somos" className="t150 text-white/[0.66] hover:text-white">
          Quiénes somos
        </Link>
        <Link href="/contacto" className="t150 text-white/[0.66] hover:text-white">
          Contacto
        </Link>
        <Link href="/privacidad" className="t150 text-white/[0.66] hover:text-white">
          Privacidad
        </Link>
      </nav>
    </footer>
  );
}
