"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowSquareOutIcon, SignOutIcon } from "@phosphor-icons/react";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EventBoard, type BoardFilters } from "@/components/admin/event-board";
import { describeDate } from "@/components/admin/event-draft";
import { EventForm } from "@/components/admin/event-form";
import { TicketMark } from "@/components/admin/ticket-mark";
import { parseJsonResponse } from "@/lib/http";
import type { GenreRecord, VenueRecord } from "@/types/catalog";
import type { EventRecord } from "@/types/event";

const FORM_HASH = "#evento";

export function AdminDashboard({
  initialEvents,
  initialVenues,
  initialGenres
}: {
  initialEvents: EventRecord[];
  initialVenues: VenueRecord[];
  initialGenres: GenreRecord[];
}) {
  const [events, setEvents] = useState(initialEvents);
  const [venues, setVenues] = useState(initialVenues);
  const [genres, setGenres] = useState(initialGenres);
  const [filters, setFilters] = useState<BoardFilters>({ period: "upcoming", query: "", month: "" });

  /** `null` = cartelera. `{ event: null }` = evento nuevo. */
  const [editing, setEditing] = useState<{ event: EventRecord | null } | null>(null);
  const [deleting, setDeleting] = useState<EventRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const [toast, setToast] = useState("");

  const dirty = useRef(false);
  const boardScroll = useRef(0);

  const handleDirty = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  /**
   * El formulario ocupa la pantalla, así que el "atrás" del celular tiene que volver a la
   * cartelera y no sacar del panel. Abrirlo suma una entrada al historial y **siempre** se
   * cierra volviendo de ella, venga el gesto del navegador o de un botón.
   */
  function openForm(event: EventRecord | null) {
    boardScroll.current = window.scrollY;
    window.history.pushState(null, "", FORM_HASH);
    setEditing({ event });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const leaveForm = useCallback(() => {
    dirty.current = false;
    window.history.back();
  }, []);

  function closeForm() {
    if (dirty.current) setDiscarding(true);
    else leaveForm();
  }

  const isOpen = editing !== null;

  useEffect(() => {
    if (!isOpen) return;

    function handlePop() {
      if (dirty.current) {
        window.history.pushState(null, "", FORM_HASH);
        setDiscarding(true);
        return;
      }
      setEditing(null);
      requestAnimationFrame(() => window.scrollTo({ top: boardScroll.current, behavior: "instant" }));
    }

    function handleUnload(event: BeforeUnloadEvent) {
      if (dirty.current) event.preventDefault();
    }

    window.addEventListener("popstate", handlePop);
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("popstate", handlePop);
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  function handleSaved(saved: EventRecord) {
    const exists = events.some((item) => item.id === saved.id);
    setEvents(exists ? events.map((item) => (item.id === saved.id ? saved : item)) : [...events, saved]);
    setToast(exists ? "Cambios guardados" : saved.published ? "Evento publicado" : "Evento guardado como oculto");
    leaveForm();
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError("");

    try {
      const response = await fetch("/api/admin/events", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: deleting.id })
      });
      await parseJsonResponse<{ ok: boolean }>(response, "No se pudo eliminar el evento.");

      setEvents((current) => current.filter((event) => event.id !== deleting.id));
      setDeleting(null);
      setToast("Evento eliminado");
      if (editing) leaveForm();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "No se pudo eliminar el evento.");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <>
      <header className="adm-top">
        <span className="adm-logo">
          <TicketMark />
          ElectroTickets
        </span>
        <nav aria-label="Panel">
          <a href="/" target="_blank" rel="noreferrer">
            <ArrowSquareOutIcon size={16} aria-hidden="true" />
            Ver la web
          </a>
          <button type="button" onClick={logout}>
            <SignOutIcon size={16} aria-hidden="true" />
            Salir
          </button>
        </nav>
      </header>

      {editing ? (
        <EventForm
          event={editing.event}
          venues={venues}
          genres={genres}
          onVenue={(venue) => setVenues((current) => upsert(current, venue))}
          onGenre={(genre) => setGenres((current) => upsert(current, genre))}
          onDirty={handleDirty}
          onSaved={handleSaved}
          onClose={closeForm}
          onDelete={setDeleting}
        />
      ) : (
        <EventBoard
          events={events}
          filters={filters}
          onFilters={setFilters}
          onCreate={() => openForm(null)}
          onEdit={openForm}
          onDelete={setDeleting}
        />
      )}

      {deleting ? (
        <ConfirmDialog
          title={`¿Eliminar ${deleting.title}?`}
          body={`${describeDate(deleting.starts_at).full}${deleting.venue_name ? ` en ${deleting.venue_name}` : ""}. La página del evento deja de existir y no se puede deshacer.`}
          confirmLabel="Eliminar evento"
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => {
            setDeleting(null);
            setDeleteError("");
          }}
          onConfirm={confirmDelete}
        />
      ) : null}

      {discarding ? (
        <ConfirmDialog
          title="¿Descartar los cambios?"
          body="Lo que cargaste en este evento todavía no se guardó."
          cancelLabel="Seguir editando"
          confirmLabel="Descartar"
          onCancel={() => setDiscarding(false)}
          onConfirm={() => {
            setDiscarding(false);
            leaveForm();
          }}
        />
      ) : null}

      <div className="adm-toast" role="status">
        {toast ? <p>{toast}</p> : null}
      </div>
    </>
  );
}

/** El catálogo devuelve el registro existente si el nombre ya estaba: no hay que duplicarlo. */
function upsert<T extends { id: string }>(records: T[], record: T) {
  return records.some((item) => item.id === record.id) ? records : [...records, record];
}
