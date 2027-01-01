# ElectroTickets - Project Context

ElectroTickets is a Next.js + Tailwind + Framer Motion + Supabase website for electronic music events in Argentina.

## Business goal

The site must generate ticket sales through Bombo referral links.

Priorities:
- trust
- fast loading
- mobile-first UX
- SEO
- WhatsApp sharing
- simple admin event upload
- conversion to ticket purchases

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Framer Motion
- Supabase
- Vercel

## Public routes

- `/`
- `/eventos`
- `/eventos/[slug]`
- `/artistas/[slug]`
- `/venues/[slug]`
- `/destacados`
- `/quienes-somos`
- `/contacto`
- `/preguntas-frecuentes`
- `/privacidad`
- `/go/[slug]`

## Private route

- `/admin`

The admin route must not be visible in public navigation.

## Business logic

- Events are loaded manually by the owner.
- Each event has a unique Bombo referral link.
- The buy button redirects through `/go/[slug]` to track clicks before sending the user to Bombo.
- Featured events appear on the homepage.
- All published events appear in `/eventos`.

## UX rules

- Public copy must generate trust and sales.
- Avoid technical/internal copy on public pages.
- Primary CTA: **Comprar en Bombo** (never just "Comprar": the purchase completes off-site,
  and discovering that after the click is where users are lost).
- Always set the expectation *before* the CTA, not below it.
- Secondary CTA: Consultar por WhatsApp.
- Community CTA: Grupo de difusión / Recibir alertas.
- Prices are deliberately not shown. Do not add a CTA that promises a price on-site; route
  price questions to WhatsApp instead.
- Keep the design dark, modern, premium and not overloaded.
- Prefer the compact `EventRow` over full-height cards in agenda listings: on mobile a 4/5
  card fills the screen and eight dates become eight screens of scrolling.
- Mobile experience is critical.

## Measurement rules

- Every CTA to `/go/[slug]` must pass a `placement`. Without it there is no way to know
  which section sells.
- `/go/[slug]` is a server redirect, so GA4 cannot observe it. Purchase clicks are tracked
  twice: `track("click_buy")` client-side before navigating, and a row in `event_clicks`
  server-side.
- Every WhatsApp CTA must carry a `WhatsappSource`.
- `/admin` no longer shows clicks or sales (removed on the owner's request, December 2026).
  Clicks keep being recorded in `event_clicks`; `event_sales`, `lib/analytics-server.ts` and
  `/api/admin/sales` still exist but nothing in the UI uses them.

## SEO rules

- Use `NEXT_PUBLIC_SITE_URL=https://electrotickets.com.ar`.
- Keep sitemap and robots working.
- Each event page must have metadata, canonical URL and Open Graph tags.
- WhatsApp previews must show a valid image.
- Use event flyer as `og:image` when available.
- Use the dynamic `/og-logo` route as fallback.
- Event titles carry artist, venue, city and year: `SOLOMUN en Mandarine Park, Buenos Aires 2026 | Entradas`.
  "CABA" is shown as "Buenos Aires" (that is how people search).
- Every lineup artist links to `/artistas/[slug]`: the artist URL never expires, so ranking
  accumulates from one date to the next. It targets "[artista] argentina" / "[artista] entradas".
- Every event page links to `/venues/[slug]` (venue name + "Todas las fechas en {venue}, {city}").
  It targets "mute mar del plata 2027" / "fechas mute 2027" and passes authority between all
  dates of the same venue.
- Event titles stay under 60 characters (Google rewrites longer ones). Meta descriptions start
  with the search ("Entradas para X en Venue, Ciudad") and end with "mesas VIP por WhatsApp".
- Multi-day festivals loaded as one event per day: same title + same Bombo link = one edition
  (`lib/festival.ts`). The first day is the page; the others 308-redirect to it and stay out of
  the sitemap. Load lineup and description on the first day.
- `/go/[slug]` answers with `X-Robots-Tag: noindex` and does not record clicks from bots.
- **An event leaves the site the moment it starts** (`starts_at`; `end_at` is ignored): Bombo
  stops selling then. Pages expire at the next start (`expireAtNextStart` in `lib/events.ts`)
  and `AgendaClock` refreshes stale or open pages. Every public page that lists or sells events
  must render `AgendaClock`.
- **Never 404 a past event.** Its URL keeps ranking and backlinks; render the "finalizado"
  state with alternatives instead.

## Admin rules

- Keep event creation simple.
- The panel ("Cartelera") has its own light look: styles in `app/admin/admin.css` (`adm-`
  prefix, scoped to `.adm`), components in `components/admin/`. Do not reuse public tokens there.
- `PUT /api/admin/events` overwrites every column: the form must send back `end_at` and
  `sort_order` even though it does not edit them.
- Dates in the form are always Argentina time, whatever the device time zone.
- The event form has an optional `Descripción` field. Empty = the page builds its own text.
  A hand-written description is the unique content that separates the page from the rest.
- City and province: `province` = "Buenos Aires", `city` = "CABA", "Mar del Plata"…
- Every event create/update/delete calls `revalidatePublicPages()` (`lib/revalidate.ts`).
  Public pages use `revalidate = 3600`; do not lower it back to 60 (Vercel ISR Writes quota).
- Do not show technical errors to the user.
- Validate flyer size before upload.
- If flyer is too large, show:
  "El flyer es demasiado pesado. Comprimilo o usá una imagen menor a 2 MB."

## Git workflow

Never push directly to `main`.

Always:
1. Create a new branch.
2. Make changes.
3. Run `npm run build`.
4. Commit changes.
5. Open a Pull Request.
6. Wait for review before merging to production.

## Safety

- Never expose `.env.local`.
- Never commit secrets.
- Do not break Supabase integration.
- Do not remove Vercel compatibility.