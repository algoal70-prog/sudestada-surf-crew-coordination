import { CalendarDays, Users, Waves } from "lucide-react";
import { SeaShiftDialog } from "@/components/app/dialogs";
import { SHIFT_HOURS, getSeaStatus } from "@/lib/business";
import { formatDate, seaStatusLabels } from "@/lib/format";
import type { OperationsData, SeaReport, Shift } from "@/types";

type BoardSlot = { date: string; shift: Shift };

export function ShiftBoard({
  slots,
  data,
  coordination = false,
  title = "Pizarra de turnos",
  emptyText = "Todavía no hay turnos cargados.",
}: {
  slots: BoardSlot[];
  data: Pick<OperationsData, "orders" | "seaReports">;
  coordination?: boolean;
  title?: string;
  emptyText?: string;
}) {
  const reports: SeaReport[] = data.seaReports;
  return (
    <section className="chalkboard overflow-hidden rounded-2xl" aria-label={title}>
      <div className="flex items-start justify-between gap-4 border-b border-sidebar-border px-4 py-4 sm:px-5">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-primary"><Waves className="size-4" /> Casita de playa</p>
          <h2 className="mt-1 font-display text-2xl font-semibold uppercase tracking-tight text-sidebar-foreground">{title}</h2>
        </div>
        <span className="mt-1 rotate-2 border border-sidebar-border px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-sidebar-foreground/60">Hoy se cuida</span>
      </div>
      {slots.length ? <div className="divide-y divide-dashed divide-sidebar-border">
        {slots.map((slot) => {
          const orders = data.orders.filter((order) => order.date === slot.date && order.shift === slot.shift && !["cerrada", "cancelada"].includes(order.status));
          const participants = orders.reduce((sum, order) => sum + order.participants, 0);
          const report = reports.find((item) => item.date === slot.date && item.shift === slot.shift);
          const hours = SHIFT_HOURS[slot.shift];
          return (
            <article key={`${slot.date}|${slot.shift}`} className="px-4 py-4 sm:px-5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[11px] capitalize text-sidebar-foreground/60"><CalendarDays className="size-3.5" /> {formatDate(slot.date)}</p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="font-display text-xl font-semibold uppercase text-sidebar-foreground">{slot.shift}</h3>
                    <span className="text-xs font-semibold text-sidebar-primary">{hours.start}:00–{hours.end}:00</span>
                  </div>
                </div>
                <span className="inline-flex w-fit rounded-full border border-sidebar-border bg-sidebar-accent px-2.5 py-1 text-[11px] font-semibold text-sidebar-foreground">{seaStatusLabels[getSeaStatus(slot, reports)]}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-sidebar-accent/45 px-3 py-2"><p className="font-display text-3xl font-semibold leading-none text-sidebar-foreground">{orders.length}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-sidebar-foreground/60">{orders.length === 1 ? "Orden" : "Órdenes"}</p></div>
                <div className="rounded-lg bg-sidebar-accent/45 px-3 py-2"><p className="flex items-center gap-2 font-display text-3xl font-semibold leading-none text-sidebar-primary"><Users className="size-4" />{participants}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-sidebar-foreground/60">En el agua</p></div>
              </div>
              <p className="mt-2 text-xs italic leading-relaxed text-sidebar-foreground/70">{report?.notes ?? "Esperando el parte de coordinación."}</p>
              {coordination ? <div className="mt-3 [&_button]:border-sidebar-border [&_button]:bg-sidebar-accent [&_button]:text-sidebar-foreground hover:[&_button]:bg-sidebar-primary hover:[&_button]:text-sidebar-primary-foreground"><SeaShiftDialog date={slot.date} shift={slot.shift} label="Actualizar parte" /></div> : null}
            </article>
          );
        })}
      </div> : <p className="px-5 py-8 text-center text-sm text-sidebar-foreground/60">{emptyText}</p>}
    </section>
  );
}
