"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketMark } from "@/components/admin/ticket-mark";

/**
 * Textos de error del login. El servidor devuelve solo un `code`; el texto se elige acá, sin
 * detalles técnicos (nada de "variable de entorno").
 */
function errorMessage(code: string | undefined, retryAfter?: number) {
  if (code === "throttled") {
    const minutes = Math.max(1, Math.ceil((retryAfter ?? 60) / 60));
    return `Demasiados intentos. Esperá ${minutes} ${minutes === 1 ? "minuto" : "minutos"} y probá de nuevo.`;
  }
  if (code === "not_configured") return "El panel todavía no está listo para entrar. Revisá la configuración en Vercel.";
  if (code === "invalid") return "Contraseña incorrecta.";
  return "No pudimos conectar. Probá de nuevo.";
}

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string; retryAfter?: number };
        setError(errorMessage(data.error, data.retryAfter));
        setLoading(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError(errorMessage(undefined));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <span className="adm-logo">
        <TicketMark />
        ElectroTickets
      </span>
      <h1>Entrar al panel</h1>
      {/* `for`/`id`, `name` y `autocomplete="current-password"`: así el gestor de contraseñas
          del celular ofrece guardarla y la completa la próxima vez. */}
      <label htmlFor="admin-password" className="adm-label">
        Contraseña
      </label>
      <input
        id="admin-password"
        name="password"
        type="password"
        autoComplete="current-password"
        enterKeyHint="done"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "admin-login-error" : undefined}
        required
      />
      {error ? (
        <p id="admin-login-error" role="alert" className="adm-error mt-2">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={loading} className="adm-btn adm-btn-primary">
        {loading ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
