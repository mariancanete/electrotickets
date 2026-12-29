"use client";

import { useEffect, useRef, useState } from "react";
import { ImageSquareIcon } from "@phosphor-icons/react";
import flyerLoader from "@/lib/flyer-loader";

/**
 * Miniatura del panel. Pasa por wsrv para no bajar 24 flyers enteros; si el proxy no puede
 * leer el origen (el flyer puede ser una URL pegada a mano), cae a la imagen original.
 */
export function FlyerThumb({ src, width }: { src: string | null; width: number }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState({ src, step: 0 });
  const step = failed.src === src ? failed.step : 0;

  // El error puede ocurrir antes de hidratar, cuando `onError` todavía no está escuchando.
  useEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) setFailed({ src, step: 1 });
  }, [src]);

  if (!src || step > 1) {
    return (
      <span className="adm-noflyer">
        <ImageSquareIcon size={width > 100 ? 28 : 18} aria-hidden="true" />
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={step === 0 ? flyerLoader({ src, width }) : src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed({ src, step: step + 1 })}
    />
  );
}
