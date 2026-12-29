"use client";

import { useMemo } from "react";
import { ArrowSquareOutIcon, MagnifyingGlassIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { describeDate, saleStateOf } from "@/components/admin/event-draft";
import { FlyerThumb } from "@/components/admin/flyer-thumb";
import { isUpcomingEvent } from "@/lib/event-dates";
import { normalizeText } from "@/lib/slugify";
import type { EventRecord } from "@/types/event";

export type BoardFilters = {
  period: "upcoming" | "past";
  query: string;
  /** Clave `2027-01`, o vacío para todos los meses. */
  month: string;
};

type BoardProps = {
  events: EventRecord[];
  filters: BoardFilters;
  onFilters: (filters: BoardFilters) => void;
  onCreate: () => void;
  onEdit: (event: EventRecord) => void;
  onDelete: (event: EventRecord) => void;
};

export function EventBoard({ events, filters, onFilters, onCreate, onEdit, onDelete }: BoardProps) {
  const { period, query, month } = filters;

  const { upcoming, past } = useMemo(() => {
    const sorted = [...events].sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    return {
      upcoming: sorted.filter((event) => isUpcomingEvent(event)),
      past: sorted.filter((event) => !isUpcomingEvent(event)).reverse()
    };
  }, [events]);

  const results = useMemo(() => {
    const needle = normalizeText(query);
    const source = period === "upcoming" ? upcoming : past;
    if (!needle) return source;
    return source.filter((event) =>
      normalizeText([event.title, event.venue_name, event.city, ...(event.lineup || [])].join(" ")).includes(needle)
    );
  }, [period, query, upcoming, past]);

  const months = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; title: string; events: EventRecord[] }>();
    for (const event of results) {
      const { monthKey, monthLabel, monthTitle } = describeDate(event.starts_at);
      const group = groups.get(monthKey) ?? { key: monthKey, label: monthLabel, title: monthTitle, events: [] };
      group.events.push(event);
      groups.set(monthKey, group);
    }
    return [...groups.values()];
  }, [results]);

  // Si la búsqueda deja afuera al mes elegido, se muestran todos en vez de una grilla vacía.
  const activeMonth = months.find((group) => group.key === month);

  return (
    <main className="adm-wrap">
      <div className="adm-head">
        <h1>Cartelera</h1>
        <div className="adm-tabs" role="group" aria-label="Período">
          <button
            type="button"
            aria-pressed={period === "upcoming"}
            onClick={() => onFilters({ ...filters, period: "upcoming", month: "" })}
          >
            Próximos <small>{upcoming.length}</small>
          </button>
          <button
            type="button"
            aria-pressed={period === "past"}
            onClick={() => onFilters({ ...filters, period: "past", month: "" })}
          >
            Pasados <small>{past.length}</small>
          </button>
        </div>
        <search className="adm-search">
          <label htmlFor="adm-q" className="adm-vh">
            Buscar eventos
          </label>
          <MagnifyingGlassIcon size={18} aria-hidden="true" />
          <input
            id="adm-q"
            type="search"
            autoComplete="off"
            placeholder="Artista o venue"
            value={query}
            onChange={(event) => onFilters({ ...filters, query: event.target.value })}
          />
        </search>
        <div className="adm-create">
          <button type="button" className="adm-btn adm-btn-primary" onClick={onCreate}>
            <PlusIcon size={18} aria-hidden="true" />
            Cargar evento
          </button>
        </div>
      </div>

      {period === "upcoming" && months.length > 1 ? (
        <div className="adm-months" role="group" aria-label="Mes">
          <button type="button" aria-pressed={!activeMonth} onClick={() => onFilters({ ...filters, month: "" })}>
            Todos <small>{results.length}</small>
          </button>
          {months.map((group) => (
            <button
              key={group.key}
              type="button"
              aria-pressed={activeMonth?.key === group.key}
              onClick={() => onFilters({ ...filters, month: group.key })}
            >
              {group.label} <small>{group.events.length}</small>
            </button>
          ))}
        </div>
      ) : null}

      {results.length === 0 ? (
        <div className="adm-empty">
          {query.trim() ? (
            <>
              <p>Ningún evento coincide con “{query.trim()}”</p>
              <button type="button" className="adm-btn adm-btn-quiet" onClick={() => onFilters({ ...filters, query: "" })}>
                Limpiar búsqueda
              </button>
            </>
          ) : (
            <p>
              {period === "upcoming"
                ? "No hay fechas próximas. Cargá la primera y aparece acá."
                : "Las fechas que terminen van a quedar guardadas acá."}
            </p>
          )}
        </div>
      ) : period === "upcoming" ? (
        <section aria-label={activeMonth ? activeMonth.title : "Todas las fechas"}>
          <ul className="adm-grid">
            {(activeMonth?.events ?? results).map((event) => (
              <Poster key={event.id} event={event} onEdit={onEdit} />
            ))}
          </ul>
        </section>
      ) : (
        <Archive events={results} onEdit={onEdit} onDelete={onDelete} />
      )}
    </main>
  );
}

function Tags({ event }: { event: EventRecord }) {
  const sale = saleStateOf(event);
  if (sale === "on_sale" && event.published) return null;

  return (
    <span className="adm-tags">
      {sale === "last_tickets" ? <span className="adm-tag adm-tag-urgent">Últimas entradas</span> : null}
      {sale === "sold_out" ? <span className="adm-tag">Sold Out</span> : null}
      {event.published ? null : <span className="adm-tag adm-tag-hidden">Oculto</span>}
    </span>
  );
}

function Poster({ event, onEdit }: { event: EventRecord; onEdit: (event: EventRecord) => void }) {
  const date = describeDate(event.starts_at);

  return (
    <li className="adm-poster">
      <div className="adm-poster-pic">
        <FlyerThumb src={event.flyer_url} width={480} />
        <Tags event={event} />
      </div>
      <div className="adm-poster-cap">
        <p className="adm-poster-date">
          <strong>{date.day}</strong>
          <span>{date.monthShort}</span>
        </p>
        <div className="adm-poster-text">
          <button type="button" className="adm-open" onClick={() => onEdit(event)}>
            {event.title}
          </button>
          <p>{event.venue_name || "Sin venue"}</p>
          {event.city ? <p>{event.city}</p> : null}
          <p>
            {date.weekday}, {date.time} h
          </p>
        </div>
      </div>
    </li>
  );
}

function Archive({
  events,
  onEdit,
  onDelete
}: {
  events: EventRecord[];
  onEdit: (event: EventRecord) => void;
  onDelete: (event: EventRecord) => void;
}) {
  return (
    <table className="adm-table">
      <thead>
        <tr>
          <th scope="col">Fecha</th>
          <th scope="col">Evento</th>
          <th scope="col" className="adm-wide">
            Venue
          </th>
          <th scope="col" className="adm-wide">
            Ciudad
          </th>
          <th scope="col" className="adm-wide">
            <span className="adm-vh">Acciones</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => (
          <tr key={event.id}>
            <td className="adm-table-date">{describeDate(event.starts_at).full}</td>
            <th scope="row">
              <span className="adm-table-title">
                <span className="adm-table-pic">
                  <FlyerThumb src={event.flyer_url} width={96} />
                </span>
                <button type="button" className="adm-open" onClick={() => onEdit(event)}>
                  {event.title}
                </button>
                {event.published ? null : <span className="adm-tag adm-tag-hidden">Oculto</span>}
              </span>
            </th>
            <td className="adm-wide">{event.venue_name}</td>
            <td className="adm-wide">{event.city}</td>
            <td className="adm-wide">
              <span className="adm-row-actions">
                <a
                  href={`/eventos/${event.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="adm-icon"
                  aria-label={`Ver ${event.title} en la web`}
                  title="Ver en la web"
                >
                  <ArrowSquareOutIcon size={18} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  className="adm-icon"
                  aria-label={`Eliminar ${event.title}`}
                  title="Eliminar"
                  onClick={() => onDelete(event)}
                >
                  <TrashIcon size={18} aria-hidden="true" />
                </button>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
