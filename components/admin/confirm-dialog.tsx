"use client";

import { useEffect, useId, useRef } from "react";

/** Confirmación nativa: el navegador resuelve foco, Escape y fondo inerte. */
export function ConfirmDialog({
  title,
  body,
  cancelLabel = "Cancelar",
  confirmLabel,
  busy = false,
  error,
  onCancel,
  onConfirm
}: {
  title: string;
  body: string;
  cancelLabel?: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="adm-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <p>{body}</p>
      {error ? (
        <p role="alert" className="adm-error">
          {error}
        </p>
      ) : null}
      <div className="adm-dialog-actions">
        <button type="button" autoFocus disabled={busy} onClick={onCancel} className="adm-btn adm-btn-quiet">
          {cancelLabel}
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className="adm-btn adm-btn-danger">
          {busy ? "Un momento…" : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
