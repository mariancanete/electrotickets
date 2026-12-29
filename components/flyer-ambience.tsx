import { FlyerImage } from "@/components/flyer-image";

/**
 * Ambiente de desktop: el flyer de la fecha, muy difuminado, detrás del primer pantallazo.
 *
 * Usa la variante de 64px (~1 KB): difuminada a 70px, una más grande no se distingue. En mobile
 * está en `display: none` y es `lazy`, así que no se descarga.
 */
export function FlyerAmbience({ src, previous }: { src: string | null; previous?: string | null }) {
  if (!src) return null;

  return (
    <div aria-hidden="true" className="ambiente">
      {previous && previous !== src ? (
        <div key={previous} className="absolute inset-0">
          <FlyerImage src={previous} alt="" sizes="64px" className="ambiente-img" />
        </div>
      ) : null}
      <div key={src} className="ambiente-entra absolute inset-0">
        <FlyerImage src={src} alt="" sizes="64px" className="ambiente-img" />
      </div>
    </div>
  );
}
