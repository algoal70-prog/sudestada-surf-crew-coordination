import { Check, ClipboardCheck, ShieldCheck } from "lucide-react";
import { getSeaStatus } from "@/lib/business";
import { seaStatusLabels } from "@/lib/format";
import type { OperationsData, Order } from "@/types";

export function SafetyChecklist({ order, data }: { order: Order; data: OperationsData }) {
  const assignments = data.assignments.filter((item) => item.orderId === order.id);
  const members = data.members.filter((item) => item.orderId === order.id);
  const seaReport = data.seaReports.find((item) => item.date === order.date && item.shift === order.shift);
  const present = members.filter((item) => item.present === true).length;
  const items = [
    {
      label: "Parte del mar",
      detail: seaReport?.notes ?? "Coordinación todavía no cargó el parte de este turno.",
      done: Boolean(seaReport),
      state: seaStatusLabels[getSeaStatus(order, data.seaReports)],
    },
    {
      label: "Asistencia marcada",
      detail: members.length ? `${present} presentes de ${members.length} integrantes cargados.` : "No hay una lista individual cargada.",
      done: !members.some((item) => item.present === null),
      state: members.some((item) => item.present === null) ? "Pendiente" : "Controlado",
    },
    {
      label: "Horas de la cuadrilla",
      detail: assignments.length ? `${assignments.filter((item) => item.actualHours !== null).length} de ${assignments.length} registros completos.` : "Todavía no hay cuadrilla asignada.",
      done: assignments.length > 0 && assignments.every((item) => item.actualHours !== null),
      state: assignments.length > 0 && assignments.every((item) => item.actualHours !== null) ? "Controlado" : "Pendiente",
    },
    {
      label: "Equipo devuelto y revisado",
      detail: order.returnChecked ? "La devolución tiene el visto bueno." : "Falta controlar la devolución e informar cualquier daño.",
      done: order.returnChecked,
      state: order.returnChecked ? "Controlado" : "Pendiente",
    },
  ];
  return (
    <section className="safety-sheet overflow-hidden rounded-xl border bg-card" aria-label={`Planilla de seguridad de ${order.code}`}>
      <header className="flex items-center justify-between gap-3 border-b-2 border-primary/25 bg-secondary/45 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ShieldCheck className="size-5" /></span>
          <div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-primary">Control de guardavidas</p><h2 className="font-display text-xl font-semibold uppercase">Planilla de seguridad</h2></div>
        </div>
        <ClipboardCheck className="size-5 text-primary/60" />
      </header>
      <ol className="divide-y divide-dashed">
        {items.map((item, index) => <li key={item.label} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
          <span className={item.done ? "mt-0.5 flex size-6 items-center justify-center rounded-md border border-success/40 bg-success-soft text-success sm:mt-0" : "mt-0.5 flex size-6 items-center justify-center rounded-md border border-input bg-background font-display text-xs font-bold text-muted-foreground sm:mt-0"}>{item.done ? <Check className="size-4" /> : index + 1}</span>
          <div className="min-w-0"><p className="text-sm font-bold">{item.label}</p><p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{item.detail}</p></div>
          <span className={item.done ? "col-start-2 text-[10px] font-bold uppercase tracking-wider text-success sm:col-start-auto" : "col-start-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:col-start-auto"}>{item.state}</span>
        </li>)}
      </ol>
    </section>
  );
}
