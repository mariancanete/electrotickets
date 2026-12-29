"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Chip } from "@/components/chips";
import { track } from "@/lib/analytics";
import { countActiveFilters, filtersToParams, HORARIOS, type Filters } from "@/lib/filters";

export type FilterOptions = {
  meses: { value: string; label: string }[];
  dias: { iso: string; label: string }[];
  generos: string[];
  zonas: string[];
};

/**
 * Filtros del listado en una sola fila — solo desktop. El mes va en chips, que es el corte más
 * usado; noche, club, género y horario, en selectores nativos.
 *
 * Escribe en la URL con `replace`: un filtro no debería dejar una entrada de historial.
 */
export function FilterBar({ options, filters }: { options: FilterOptions; filters: Filters }) {
  const router = useRouter();
  const pathname = usePathname();

  function apply(key: keyof Filters, value: string) {
    const next: Filters = { ...filters, [key]: value };
    // Mes y noche son el mismo corte a distinta escala: elegir uno suelta el otro, si no
    // "Febrero" más una noche de enero daría siempre vacío.
    if (key === "mes") next.dia = "";
    if (key === "dia") next.mes = "";
    track("select_filter", { filter: key, value: value || "(ninguno)" });

    const search = filtersToParams(next).toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  const plain = (values: string[]) => values.map((value) => ({ value, label: value }));
  const selects: { key: keyof Filters; label: string; options: { value: string; label: string }[] }[] = [
    { key: "dia", label: "Todas las noches", options: options.dias.map((d) => ({ value: d.iso, label: d.label })) },
    { key: "zona", label: "Todos los clubes", options: plain(options.zonas) },
    { key: "genero", label: "Todos los géneros", options: plain(options.generos) },
    { key: "horario", label: "Cualquier horario", options: !options.dias.length ? [] : HORARIOS.map((h) => ({ value: h.value, label: h.label })) }
  ];

  return (
    <div role="group" aria-label="Filtros" className="hidden flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:flex">
      <div className="flex flex-wrap gap-2">
      {options.meses.map((mes) => (
        <button
          key={mes.value}
          type="button"
          aria-pressed={filters.mes === mes.value}
          onClick={() => apply("mes", filters.mes === mes.value ? "" : mes.value)}
          className="rounded-full"
        >
          <Chip active={filters.mes === mes.value} className="!h-10 !px-4 !text-[14px] !font-bold">
            {mes.label}
          </Chip>
        </button>
      ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {selects.filter((select) => select.options.length).map((select) => (
          <select
            key={select.key}
            aria-label={select.label}
            value={filters[select.key]}
            onChange={(event) => apply(select.key, event.target.value)}
            className={`selector t150 ${filters[select.key] ? "selector-activo" : ""}`}
          >
            <option value="">{select.label}</option>
            {select.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ))}
        {countActiveFilters(filters) ? (
          <Link
            href="/eventos"
            replace
            scroll={false}
            className="flex h-10 items-center px-2 text-[14px] font-bold underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            Limpiar
          </Link>
        ) : null}
      </div>
    </div>
  );
}
