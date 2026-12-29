"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftIcon, ArrowSquareOutIcon, ImageSquareIcon } from "@phosphor-icons/react";
import {
  emptyDraft,
  fromLocalInput,
  saleStates,
  splitLineup,
  toDraft,
  toPayload,
  type EventDraft
} from "@/components/admin/event-draft";
import { GridCard } from "@/components/grid-card";
import { compressFlyer, FLYER_MAX_BYTES, formatBytes } from "@/lib/compress-flyer";
import { parseJsonResponse } from "@/lib/http";
import type { GenreRecord, VenueRecord } from "@/types/catalog";
import type { EventRecord } from "@/types/event";

const NEW = "__new";
const TOO_HEAVY = "El flyer es demasiado pesado. Comprimilo o usá una imagen menor a 2 MB.";

const emptyVenue = { name: "", address: "", city: "CABA", province: "Buenos Aires", map_url: "" };

type RequiredField = "title" | "starts_at" | "bombo_url";

/** En el orden en que aparecen: el foco va al primero que falte. */
const requiredFields: { field: RequiredField; message: string }[] = [
  { field: "title", message: "Escribí el título del evento" },
  { field: "starts_at", message: "Elegí la fecha y la hora" },
  { field: "bombo_url", message: "Pegá el link de vendedor de Bombo" }
];

type EventFormProps = {
  /** `null` = evento nuevo. */
  event: EventRecord | null;
  venues: VenueRecord[];
  genres: GenreRecord[];
  onVenue: (venue: VenueRecord) => void;
  onGenre: (genre: GenreRecord) => void;
  onDirty: (dirty: boolean) => void;
  onSaved: (event: EventRecord) => void;
  onClose: () => void;
  onDelete: (event: EventRecord) => void;
};

export function EventForm({
  event,
  venues,
  genres,
  onVenue,
  onGenre,
  onDirty,
  onSaved,
  onClose,
  onDelete
}: EventFormProps) {
  const [initial] = useState<EventDraft>(() => (event ? toDraft(event) : emptyDraft));
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<RequiredField, string>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [flyer, setFlyer] = useState<{ file: File; preview: string } | null>(null);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const [flyerNote, setFlyerNote] = useState("Se comprime solo al elegirlo");

  const [venueDraft, setVenueDraft] = useState<typeof emptyVenue | null>(null);
  const [genreDraft, setGenreDraft] = useState<string | null>(null);
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [catalogError, setCatalogError] = useState("");

  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const dirty = Boolean(flyer) || JSON.stringify(draft) !== JSON.stringify(initial);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  useEffect(() => headingRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    if (!flyer) return;
    return () => URL.revokeObjectURL(flyer.preview);
  }, [flyer]);

  function update<K extends keyof EventDraft>(key: K, value: EventDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  // Un evento viejo puede tener un venue o un género que no está en el catálogo: se suma a la
  // lista para que el selector lo muestre y guardar no lo borre.
  const venueNames = useMemo(() => withCurrent(venues, draft.venue_name), [venues, draft.venue_name]);
  const genreNames = useMemo(() => withCurrent(genres, draft.genre), [genres, draft.genre]);

  function applyVenue(venue: VenueRecord) {
    setDraft((current) => ({
      ...current,
      venue_name: venue.name,
      venue_address: venue.address || "",
      city: venue.city || "CABA",
      province: venue.province || "Buenos Aires",
      map_url: venue.map_url || ""
    }));
  }

  function selectVenue(name: string) {
    setCatalogError("");
    if (name === NEW) {
      setVenueDraft(emptyVenue);
      return;
    }
    setVenueDraft(null);
    const venue = venues.find((item) => item.name === name);
    if (venue) applyVenue(venue);
    else if (!name) {
      const { venue_name, venue_address, city, province, map_url } = emptyDraft;
      setDraft((current) => ({ ...current, venue_name, venue_address, city, province, map_url }));
    }
  }

  function selectGenre(name: string) {
    setCatalogError("");
    if (name === NEW) {
      setGenreDraft("");
      return;
    }
    setGenreDraft(null);
    update("genre", name);
  }

  async function saveCatalog<T>(body: unknown, fallback: string) {
    setCatalogBusy(true);
    setCatalogError("");
    try {
      const response = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      return await parseJsonResponse<T>(response, fallback);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : fallback);
      return null;
    } finally {
      setCatalogBusy(false);
    }
  }

  async function saveVenue() {
    if (!venueDraft?.name.trim()) {
      setCatalogError("Escribí el nombre del venue");
      return;
    }
    const result = await saveCatalog<{ venue: VenueRecord }>(
      { type: "venue", venue: venueDraft },
      "No se pudo guardar el venue."
    );
    if (!result) return;
    onVenue(result.venue);
    applyVenue(result.venue);
    setVenueDraft(null);
  }

  async function saveGenre() {
    const name = genreDraft?.trim();
    if (!name) {
      setCatalogError("Escribí el nombre del género");
      return;
    }
    const result = await saveCatalog<{ genre: GenreRecord }>(
      { type: "genre", genre: { name, sort_order: genres.length + 1 } },
      "No se pudo guardar el género."
    );
    if (!result) return;
    onGenre(result.genre);
    update("genre", result.genre.name);
    setGenreDraft(null);
  }

  /**
   * El flyer se comprime apenas se elige, no al guardar: así se ve el resultado antes de
   * publicar ("2,4 MB → 280 KB") y, si igual queda pesado, el aviso aparece en el momento.
   */
  async function selectFlyer(file: File | undefined) {
    if (!file) return;

    const accept = (accepted: File, note: string) => {
      if (accepted.size > FLYER_MAX_BYTES) {
        setFlyerNote(TOO_HEAVY);
        return;
      }
      setFlyer({ file: accepted, preview: URL.createObjectURL(accepted) });
      setFlyerNote(note);
    };

    setFlyerBusy(true);
    setFlyerNote("Optimizando el flyer…");
    try {
      const result = await compressFlyer(file);
      accept(
        result.file,
        result.compressed
          ? `Optimizado: ${formatBytes(result.originalBytes)} → ${formatBytes(result.file.size)}`
          : `Listo: ${formatBytes(result.file.size)}`
      );
    } catch {
      // Si la compresión falla por algo del navegador, se sube el original siempre que entre
      // en el límite: nunca bloquear la carga de un evento por una optimización.
      accept(file, `Listo: ${formatBytes(file.size)}`);
    } finally {
      setFlyerBusy(false);
    }
  }

  async function uploadFlyer() {
    if (!flyer) return draft.flyer_url;

    const body = new FormData();
    body.append("file", flyer.file);
    const response = await fetch("/api/admin/upload", { method: "POST", body });
    const result = await parseJsonResponse<{ publicUrl: string }>(response, "No se pudo subir el flyer.");
    return result.publicUrl;
  }

  async function handleSubmit(submitEvent: React.FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (saving || flyerBusy) return;

    const missing = requiredFields.filter(({ field }) => !draft[field].trim());
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map(({ field, message }) => [field, message])));
      formRef.current?.querySelector<HTMLInputElement>(`#adm-${missing[0].field}`)?.focus();
      return;
    }

    setSaving(true);
    setSaveError("");
    try {
      const payload = toPayload(draft, await uploadFlyer());
      const response = await fetch("/api/admin/events", {
        method: event ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await parseJsonResponse<{ event: EventRecord }>(response, "No se pudo guardar el evento.");
      onSaved(result.event);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "No se pudo guardar el evento.");
      setSaving(false);
    }
  }

  const flyerSrc = flyer?.preview || draft.flyer_url;
  const saveLabel = event ? "Guardar cambios" : draft.published ? "Publicar evento" : "Guardar oculto";

  /** Campo de texto común. Los obligatorios muestran su error debajo. */
  function text(
    key: "title" | "bombo_url" | "price_label" | "video_url" | "venue_address" | "city" | "province" | "map_url",
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & { optional?: boolean } = {}
  ) {
    const { optional, ...inputProps } = props;
    const error = key in errors ? errors[key as RequiredField] : undefined;
    return (
      <Field id={`adm-${key}`} label={label} optional={optional} error={error}>
        <input
          id={`adm-${key}`}
          value={draft[key]}
          onChange={(change) => update(key, change.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `adm-${key}-error` : undefined}
          {...inputProps}
        />
      </Field>
    );
  }

  return (
    <form ref={formRef} noValidate onSubmit={handleSubmit} aria-labelledby="adm-form-title" className="adm-form">
      <div className="adm-form-wrap">
        <button type="button" className="adm-btn adm-back" onClick={onClose}>
          <ArrowLeftIcon size={18} aria-hidden="true" />
          Cartelera
        </button>

        <div className="adm-form-cols">
          <div>
            <h1 id="adm-form-title" ref={headingRef} tabIndex={-1}>
              {event ? "Editar evento" : "Nuevo evento"}
            </h1>

            <Section title="El evento">
              <div className="adm-flyer">
                <div className="adm-flyer-pic">
                  {flyerSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={flyerSrc} alt="Flyer cargado" />
                  ) : (
                    <ImageSquareIcon size={24} aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="adm-label">Flyer</p>
                  <p className="adm-hint" role="status">
                    {flyerNote}
                  </p>
                  <label className="adm-btn adm-btn-quiet adm-file">
                    {flyerSrc ? "Cambiar imagen" : "Elegir imagen"}
                    <input
                      type="file"
                      accept="image/*"
                      className="adm-vh"
                      disabled={flyerBusy || saving}
                      onChange={(change) => {
                        void selectFlyer(change.target.files?.[0]);
                        // Permite volver a elegir el mismo archivo después de un error.
                        change.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              {text("title", "Título", { placeholder: "Ej: CAMELPHAT", required: true })}

              <Field id="adm-genre" label="Género">
                <select
                  id="adm-genre"
                  value={genreDraft === null ? draft.genre : NEW}
                  onChange={(change) => selectGenre(change.target.value)}
                >
                  <option value="">Elegí un género</option>
                  {genreNames.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                  <option value={NEW}>Agregar género nuevo…</option>
                </select>
              </Field>
              {genreDraft !== null ? (
                <div className="adm-inset">
                  <Field id="adm-new-genre" label="Nombre del género">
                    <input
                      id="adm-new-genre"
                      autoFocus
                      value={genreDraft}
                      onChange={(change) => setGenreDraft(change.target.value)}
                      onKeyDown={(key) => {
                        if (key.key !== "Enter" || key.nativeEvent.isComposing) return;
                        key.preventDefault();
                        void saveGenre();
                      }}
                      placeholder="Ej: Hard Groove"
                    />
                  </Field>
                  <CatalogError message={catalogError} />
                  <button type="button" className="adm-btn adm-btn-quiet" disabled={catalogBusy} onClick={saveGenre}>
                    {catalogBusy ? "Guardando…" : "Guardar género"}
                  </button>
                </div>
              ) : null}
            </Section>

            <Section title="Cuándo y dónde">
              <Field id="adm-starts_at" label="Fecha y hora" error={errors.starts_at}>
                <input
                  id="adm-starts_at"
                  type="datetime-local"
                  required
                  value={draft.starts_at}
                  onChange={(change) => update("starts_at", change.target.value)}
                  aria-invalid={errors.starts_at ? true : undefined}
                  aria-describedby={errors.starts_at ? "adm-starts_at-error" : undefined}
                />
              </Field>

              <div>
                <Field id="adm-venue" label="Venue">
                  <select
                    id="adm-venue"
                    value={venueDraft ? NEW : draft.venue_name}
                    onChange={(change) => selectVenue(change.target.value)}
                  >
                    <option value="">Elegí un venue</option>
                    {venueNames.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                    <option value={NEW}>Agregar venue nuevo…</option>
                  </select>
                </Field>
                {draft.venue_name && !venueDraft ? (
                  <details className="adm-place">
                    <summary>
                      <span>{[draft.venue_address, draft.city].filter(Boolean).join(", ")}</span>
                      <span className="adm-link">Editar dirección</span>
                    </summary>
                    <div className="adm-stack">
                      {text("venue_address", "Dirección")}
                      <div className="adm-two">
                        {text("city", "Ciudad")}
                        {text("province", "Provincia")}
                      </div>
                      {text("map_url", "Link de Google Maps", { optional: true, type: "url" })}
                    </div>
                  </details>
                ) : null}
              </div>

              {venueDraft ? (
                <div className="adm-inset">
                  <Field id="adm-new-venue" label="Nombre del venue">
                    <input
                      id="adm-new-venue"
                      autoFocus
                      value={venueDraft.name}
                      onChange={(change) => setVenueDraft({ ...venueDraft, name: change.target.value })}
                      placeholder="Ej: The Bow"
                    />
                  </Field>
                  <Field id="adm-new-address" label="Dirección">
                    <input
                      id="adm-new-address"
                      value={venueDraft.address}
                      onChange={(change) => setVenueDraft({ ...venueDraft, address: change.target.value })}
                    />
                  </Field>
                  <div className="adm-two">
                    <Field id="adm-new-city" label="Ciudad">
                      <input
                        id="adm-new-city"
                        value={venueDraft.city}
                        onChange={(change) => setVenueDraft({ ...venueDraft, city: change.target.value })}
                      />
                    </Field>
                    <Field id="adm-new-province" label="Provincia">
                      <input
                        id="adm-new-province"
                        value={venueDraft.province}
                        onChange={(change) => setVenueDraft({ ...venueDraft, province: change.target.value })}
                      />
                    </Field>
                  </div>
                  <Field id="adm-new-map" label="Link de Google Maps" optional>
                    <input
                      id="adm-new-map"
                      type="url"
                      value={venueDraft.map_url}
                      onChange={(change) => setVenueDraft({ ...venueDraft, map_url: change.target.value })}
                    />
                  </Field>
                  <CatalogError message={catalogError} />
                  <button type="button" className="adm-btn adm-btn-quiet" disabled={catalogBusy} onClick={saveVenue}>
                    {catalogBusy ? "Guardando…" : "Guardar venue y usarlo"}
                  </button>
                </div>
              ) : null}
            </Section>

            <Section title="Venta">
              {text("bombo_url", "Link de vendedor Bombo", { placeholder: "https://…", type: "url", required: true })}
              <fieldset className="adm-segment">
                <legend className="adm-label">Estado de venta</legend>
                <div>
                  {saleStates.map((option) => (
                    <label key={option.value}>
                      <input
                        type="radio"
                        name="sale"
                        className="adm-vh"
                        checked={draft.sale === option.value}
                        onChange={() => update("sale", option.value)}
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {text("price_label", "Banda de precios", { placeholder: "$20.000 - $35.000", optional: true })}
            </Section>

            <Section title="Página del evento">
              <Field id="adm-lineup" label="Lineup" optional>
                <textarea
                  id="adm-lineup"
                  rows={3}
                  value={draft.lineup}
                  onChange={(change) => update("lineup", change.target.value)}
                  placeholder="Un artista por línea"
                />
              </Field>
              {/* Si queda vacía, la página arma sola un texto con fecha, venue y lineup. Un texto
                  propio es lo que distingue a la página en Google de las demás fechas. */}
              <Field id="adm-description" label="Descripción" optional>
                <textarea
                  id="adm-description"
                  rows={4}
                  value={draft.description}
                  onChange={(change) => update("description", change.target.value)}
                  placeholder="Quién toca, dónde y por qué no hay que perdérsela. Si la dejás vacía, el texto se arma solo."
                />
              </Field>
              {text("video_url", "Videoset de YouTube", {
                placeholder: "https://youtube.com/…",
                type: "url",
                optional: true
              })}
              <Field id="adm-flyer_url" label="URL del flyer" optional>
                <input
                  id="adm-flyer_url"
                  type="url"
                  value={draft.flyer_url}
                  onChange={(change) => {
                    // Lo último que se carga es lo que vale: pegar una URL descarta el archivo.
                    setFlyer(null);
                    update("flyer_url", change.target.value);
                  }}
                  placeholder="Para usar una imagen que ya está en internet"
                />
              </Field>
            </Section>

            <Section title="Visibilidad">
              <div className="adm-switches">
                <Switch
                  label="Publicado"
                  hint="Visible en la web"
                  checked={draft.published}
                  onChange={(checked) => update("published", checked)}
                />
                <Switch
                  label="Destacado"
                  hint="Aparece en la home"
                  checked={draft.featured}
                  onChange={(checked) => update("featured", checked)}
                />
              </div>
            </Section>
          </div>

          <Preview draft={draft} flyerSrc={flyerSrc} />
        </div>
      </div>

      <div className="adm-savebar">
        {saveError ? (
          <p role="alert" className="adm-error">
            {saveError}
          </p>
        ) : null}
        <div>
          {event ? (
            <>
              <button type="button" className="adm-btn adm-btn-text" disabled={saving} onClick={() => onDelete(event)}>
                Eliminar
              </button>
              <a
                href={`/eventos/${event.slug}`}
                target="_blank"
                rel="noreferrer"
                className="adm-icon"
                aria-label="Ver en la web"
                title="Ver en la web"
              >
                <ArrowSquareOutIcon size={18} aria-hidden="true" />
              </a>
            </>
          ) : null}
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn-quiet" disabled={saving} onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={saving || flyerBusy}>
            {saving ? "Guardando…" : saveLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Nombres del catálogo en orden alfabético, más el valor actual si no está entre ellos. */
function withCurrent(records: { name: string }[], current: string) {
  const names = new Set(records.map((record) => record.name));
  if (current) names.add(current);
  return [...names].sort((a, b) => a.localeCompare(b, "es"));
}

/**
 * La card de la grilla pública, tal cual, con lo que se está cargando. `inert` porque es una
 * muestra: ni sus links ni su CTA de compra tienen que poder activarse desde el panel.
 */
function Preview({ draft, flyerSrc }: { draft: EventDraft; flyerSrc: string }) {
  const startsAt = fromLocalInput(draft.starts_at);
  const { sale, ...fields } = draft;

  // En la web la proporción la calcula el servidor; acá se mide el flyer recién elegido.
  const [measured, setMeasured] = useState<{ src: string; ratio: number } | null>(null);
  useEffect(() => {
    if (!flyerSrc) return;
    const image = new Image();
    image.onload = () => setMeasured({ src: flyerSrc, ratio: image.naturalHeight / image.naturalWidth });
    image.src = flyerSrc;
    return () => {
      image.onload = null;
    };
  }, [flyerSrc]);

  const event: EventRecord = {
    ...fields,
    id: draft.id || "preview",
    title: draft.title || "Título del evento",
    // Sin slug todavía, los links de la card apuntan al listado y no a una página inexistente.
    slug: draft.slug,
    flyer_url: flyerSrc || null,
    flyer_ratio: measured?.src === flyerSrc ? measured.ratio : null,
    lineup: splitLineup(draft.lineup),
    // Sin fecha todavía se usa una fija: la card necesita una para poder dibujarse.
    starts_at: startsAt || "2027-01-01T02:59:00.000Z",
    last_tickets: sale === "last_tickets",
    sold_out: sale === "sold_out",
    clicks_count: 0,
    created_at: "",
    updated_at: ""
  };

  return (
    <aside className="adm-preview" aria-label="Vista previa">
      <p className="adm-label">Así se va a ver en la web</p>
      <div className="adm-preview-card" inert>
        <GridCard event={event} placement="listado_card" />
      </div>
      <p className="adm-hint">
        {!startsAt
          ? "Falta la fecha: la que se ve es de ejemplo"
          : !draft.published
            ? "Oculto: no aparece en la web hasta que lo publiques"
            : draft.featured
              ? "Visible en la web y destacado en la home"
              : "Visible en la web"}
      </p>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="adm-section">
      <h2>{title}</h2>
      <div className="adm-stack">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  optional,
  error,
  children
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="adm-field">
      <label htmlFor={id} className="adm-label">
        {label}
        {optional ? <span>Opcional</span> : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="adm-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CatalogError({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="adm-error">
      {message}
    </p>
  ) : null;
}

function Switch({
  label,
  hint,
  checked,
  onChange
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="adm-switch">
      <span>
        <span className="adm-label">{label}</span>
        <span className="adm-hint">{hint}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(change) => onChange(change.target.checked)} />
    </label>
  );
}
