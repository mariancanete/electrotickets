"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Esperas entre intentos. Hacen falta varios: el primer pedido tras el vencimiento trae la copia
 * vieja y recién ahí se regenera. Al llegar la agenda nueva cambia `nextStart` y se cortan.
 */
const RETRY_MS = [2000, 3000, 5000, 10000, 20000, 60000];
const MAX_WAIT_MS = 60 * 60 * 1000;

/**
 * Saca de pantalla una fecha apenas empieza.
 *
 * El servidor hace vencer la página justo a esa hora (`expireAtNextStart` en `lib/events.ts`),
 * pero ISR le entrega la copia vieja a la primera visita mientras regenera, y una pestaña
 * abierta no se entera. Si la hora ya pasó, pide la página de nuevo. Los intentos son pocos y
 * fijos: un dispositivo con la hora adelantada no se queda recargando.
 */
export function AgendaClock({ nextStart }: { nextStart: string | null }) {
  const router = useRouter();

  useEffect(() => {
    if (!nextStart) return;
    const startsAt = new Date(nextStart).getTime();
    if (Number.isNaN(startsAt)) return;

    let attempt = 0;
    let timer: ReturnType<typeof setTimeout>;

    const schedule = () => {
      const wait = startsAt - Date.now();
      if (wait > 0) {
        timer = setTimeout(schedule, Math.min(wait, MAX_WAIT_MS));
        return;
      }
      if (attempt >= RETRY_MS.length) return;
      timer = setTimeout(() => {
        router.refresh();
        schedule();
      }, RETRY_MS[attempt++]);
    };

    schedule();
    return () => clearTimeout(timer);
  }, [nextStart, router]);

  return null;
}
