import { GridCard } from "@/components/grid-card";
import type { CtaPlacement } from "@/lib/analytics";
import { formatMonthHeading, getMonthKey } from "@/lib/dates";
import type { EventRecord } from "@/types/event";

/** Pared de flyers agrupada por mes. Solo desktop. Espera las fechas ya ordenadas. */
export function MonthWall({
  events,
  placement,
  priorityFirst = false
}: {
  events: EventRecord[];
  placement: CtaPlacement;
  /** Solo donde la pared arranca arriba del pliegue. */
  priorityFirst?: boolean;
}) {
  const months: { key: string; events: EventRecord[] }[] = [];

  for (const event of events) {
    const key = getMonthKey(event.starts_at);
    const last = months[months.length - 1];
    if (last?.key === key) last.events.push(event);
    else months.push({ key, events: [event] });
  }

  return (
    <div className="hidden flex-col gap-16 lg:flex">
      {months.map((month, monthIndex) => (
        <section key={month.key} aria-labelledby={`mes-${month.key}`}>
          <h2
            id={`mes-${month.key}`}
            className="mb-[22px] flex items-baseline gap-3 text-[32px] font-extrabold leading-none tracking-[-0.03em]"
          >
            {formatMonthHeading(month.events[0].starts_at)}
            <span className="text-[15px] font-semibold tracking-normal text-white/75">
              {month.events.length} {month.events.length === 1 ? "fecha" : "fechas"}
            </span>
          </h2>
          <div className="muro">
            {month.events.map((event, index) => (
              <GridCard
                key={event.id}
                event={event}
                placement={placement}
                priority={priorityFirst && monthIndex === 0 && index === 0}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
