import Link from "next/link";
import { Icon, Mark } from "@/components/icons";

/**
 * Lockup de marca. El logo *es* la tipografía: el isotipo en un troquel cian, y el
 * nombre partido en "ELECTRO" (display) sobre una regla, con "TICKETS" en mono abajo.
 *
 * El cian del troquel y de la regla es identidad de marca, no un CTA: es un filete y
 * un contenedor de 34px, nunca una superficie que se pueda confundir con un botón de compra.
 */
export function Wordmark({ size = "sm" }: { size?: "sm" | "md" }) {
  // `md` es el del header superior de desktop, un punto más grande. `sm` es el de siempre y
  // es el valor por defecto: nada de mobile cambia por existir esta variante.
  const md = size === "md";

  return (
    <span className="flex items-center gap-[10px]">
      <span
        className={`grid flex-none place-items-center rounded-[10px] bg-cta text-ink ${
          md ? "h-[38px] w-[38px] rounded-[11px]" : "h-[34px] w-[34px]"
        }`}
      >
        <Mark size={md ? 25 : 22} />
      </span>
      <span className="flex flex-col items-start">
        <span className={`wordmark-electro leading-none ${md ? "text-[19px]" : "text-[17px]"}`}>ELECTRO</span>
        <span className="mt-[3px] h-[2px] w-full bg-cta" />
        <span
          className={`wordmark-tickets mt-[3px] leading-none text-white/85 ${
            md ? "text-[8.6px]" : "text-[8px]"
          }`}
        >
          TICKETS
        </span>
      </span>
    </span>
  );
}

/** Cabecera simple de pantalla interna: flecha de volver + título. */
export function ScreenHeader({
  title,
  backHref,
  icon = "back"
}: {
  title: string;
  backHref: string;
  icon?: "back" | "x";
}) {
  return (
    <div className="gutter flex flex-none items-center gap-3 pb-[14px] pt-1 lg:pb-6 lg:pt-8">
      <Link
        href={backHref}
        aria-label="Volver"
        className="grid h-[42px] w-[42px] flex-none place-items-center rounded-full border border-white/[0.16] text-white"
      >
        <Icon name={icon} size={19} />
      </Link>
      <h1 className="text-[22px] font-bold leading-none tracking-[-0.03em] lg:text-[32px]">{title}</h1>
    </div>
  );
}

/** Cabecera de pantalla raíz de tab: título grande, sin volver. */
export function TabHeader({
  eyebrow,
  title,
  description
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="gutter flex-none pb-4 pt-1 lg:pb-6 lg:pt-[34px]">
      {eyebrow ? (
        <p className="font-mono text-[10px] font-bold uppercase leading-none tracking-[0.22em] text-white/55 lg:hidden">
          {eyebrow}
        </p>
      ) : null}
      <h1
        className={`text-[26px] font-bold leading-none tracking-[-0.035em] lg:text-[40px] ${
          eyebrow ? "mt-[9px] lg:mt-0" : ""
        }`}
      >
        {title}
      </h1>
      {description ? (
        <p className="mt-2 text-[13px] leading-[1.5] text-white/55 lg:mt-3 lg:text-[14px]">{description}</p>
      ) : null}
    </div>
  );
}
