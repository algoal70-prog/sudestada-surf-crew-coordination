import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CalendarDays, CheckCircle2, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { IndividualClassDialog, SeaShiftDialog } from "@/components/app/dialogs";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { OrderCard } from "@/components/app/order-card";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getOrderStatus, getSeaStatus, isActiveOrder, toDateKey } from "@/lib/business";
import { formatDate, orderActivity, orderStatusLabels, orderTitle } from "@/lib/format";
import { pageHead } from "@/lib/head";
import type { Shift } from "@/types";

export const Route = createFileRoute("/_authenticated/ordenes")({
  component: OrdersPage,
  head: () => pageHead("Órdenes de jornada", "Órdenes confirmadas con su turno, estado del mar, equipo, cuadrilla, cierre y clases individuales."),
});

function OrdersPage() {
  const { data, profile } = useVisibleData();
  const now = useNow();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("vigentes");
  const sorted = useMemo(() => [...data.orders].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`)), [data.orders]);
  const orders = sorted.filter((order) => {
    const group = data.groups.find((item) => item.id === order.groupId);
    const matches = `${order.code} ${orderTitle(order, group)} ${orderActivity(order)}`.toLowerCase().includes(search.toLowerCase());
    const status = getOrderStatus(order, now);
    return matches && (filter === "todas" || (filter === "vigentes" ? isActiveOrder(order) : status === filter));
  });
  const active = data.orders.filter(isActiveOrder);
  const today = toDateKey(now);
  const slots = [...new Map(active.filter((order) => order.date >= today).map((order) => [`${order.date}|${order.shift}`, { date: order.date, shift: order.shift }])).values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);
  const coordination = profile.role === "coordinacion";

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="El centro de la operación" title={profile.role === "profe" ? "Mis jornadas" : "Órdenes"} description="Cada orden nace con la seña y reúne turno, mar, equipo, cuadrilla y cierre." actions={coordination ? <><SeaShiftDialog /><IndividualClassDialog /></> : undefined} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Vigentes" value={String(active.length)} detail="Con reserva en su turno" icon={<CalendarDays className="size-4" />} />
        <StatCard label="Por resolver" value={String(active.filter((item) => ["confirmada_faltantes", "en_alerta"].includes(item.status)).length)} detail="Faltantes o alerta" icon={<AlertTriangle className="size-4" />} tone="warning" />
        <StatCard label="Por cerrar" value={String(active.filter((item) => getOrderStatus(item, now) === "realizada").length)} detail="Jornadas realizadas" icon={<CheckCircle2 className="size-4" />} tone="success" />
      </div>
      {slots.length ? (
        <section className="mb-6">
          <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Mar por turno</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {slots.map((slot) => {
              const report = data.seaReports.find((item) => item.date === slot.date && item.shift === slot.shift);
              return (
                <Card key={`${slot.date}${slot.shift}`} className="py-0 shadow-soft"><CardContent className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                  <div className="min-w-0"><p className="text-sm font-semibold capitalize">{formatDate(slot.date)} · {slot.shift}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{report?.notes ?? "Coordinación todavía no lo evaluó."}</p></div>
                  <StatusBadge status={getSeaStatus(slot, data.seaReports)} />
                  {coordination ? <div className="col-span-2"><SeaShiftDialog date={slot.date} shift={slot.shift as Shift} label="Marcar este turno" /></div> : null}
                </CardContent></Card>
              );
            })}
          </div>
        </section>
      ) : null}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar orden" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar orden, grupo o disciplina…" className="h-10 bg-card pl-9" /></div>
        <select aria-label="Filtrar por estado" value={filter} onChange={(event) => setFilter(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm">
          <option value="vigentes">Vigentes</option>
          <option value="todas">Todas</option>
          {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {orders.length ? <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{orders.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} showResources={coordination || profile.role === "equipo"} />)}</div> : <EmptyState title="No hay órdenes para mostrar" description="Las órdenes aparecen cuando se registra la seña de un presupuesto aprobado." />}
    </div>
  );
}
