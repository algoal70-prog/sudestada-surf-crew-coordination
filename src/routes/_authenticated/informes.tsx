import { createFileRoute } from "@tanstack/react-router";
import { Activity as ActivityIcon, ArrowDownToLine, CircleDollarSign, TrendingUp, Users, Waves } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/app/access-denied";
import { PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useVisibleData } from "@/hooks/use-visible-data";
import { ACTIVITY_RULES, getBalance } from "@/lib/business";
import { currency } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { ACTIVITIES } from "@/types";

export const Route = createFileRoute("/_authenticated/informes")({
  component: ReportsPage,
  head: () => pageHead("Informes", "Lectura consolidada de actividad, participantes, cobranzas, liquidaciones y mix de actividades."),
});

function ReportsPage() {
  const { data, profile } = useVisibleData();
  if (profile.role !== "coordinacion") return <AccessDenied />;
  const billed = data.orders.reduce((sum, order) => sum + order.total, 0);
  const collected = data.movements.filter((item) => item.type === "cobro").reduce((sum, item) => sum + item.amount, 0);
  const payouts = data.movements.filter((item) => item.type === "liquidacion").reduce((sum, item) => sum + item.amount, 0);
  const pending = data.orders.reduce((sum, order) => sum + getBalance(order, data.movements), 0);
  const participants = data.orders.reduce((sum, order) => sum + order.participants, 0);
  const maxActivity = Math.max(...ACTIVITIES.map((activity) => data.orders.filter((order) => order.activity === activity).reduce((sum, order) => sum + order.total, 0)), 1);

  function exportCsv() {
    const rows = [
      ["orden", "grupo", "actividad", "fecha", "participantes", "presupuesto", "cobrado", "saldo", "estado"],
      ...data.orders.map((order) => {
        const group = data.groups.find((item) => item.id === order.groupId);
        return [order.code, group?.name ?? "", order.activity, order.date, String(order.participants), String(order.total), String(order.total - getBalance(order, data.movements)), String(getBalance(order, data.movements)), order.status];
      }),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "informe-sudestada.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Informe descargado en CSV");
  }

  return <div className="animate-rise-in"><PageHeader eyebrow="Solo lectura · Datos consolidados" title="Informes" description="Una mirada de negocio sin tocar la operación." actions={<Button variant="outline" onClick={exportCsv} className="rounded-xl"><ArrowDownToLine className="size-4" /> Exportar CSV</Button>} />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Presupuestado" value={currency.format(billed)} detail={`${data.orders.length} órdenes generadas`} icon={<CircleDollarSign className="size-4" />} /><StatCard label="Cobrado" value={currency.format(collected)} detail={`${billed ? Math.round((collected / billed) * 100) : 0}% del presupuesto`} icon={<TrendingUp className="size-4" />} tone="success" /><StatCard label="Por cobrar" value={currency.format(pending)} detail="Saldo abierto" icon={<CircleDollarSign className="size-4" />} tone="warning" /><StatCard label="Participantes" value={String(participants)} detail="En todas las jornadas" icon={<Users className="size-4" />} /></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Facturación por actividad</CardTitle><p className="text-xs text-muted-foreground">Presupuesto total de órdenes generadas</p></CardHeader><CardContent className="space-y-5 pb-6">{ACTIVITIES.map((activity) => { const activityOrders = data.orders.filter((order) => order.activity === activity); const value = activityOrders.reduce((sum, order) => sum + order.total, 0); return <div key={activity}><div className="mb-2 flex items-end justify-between gap-3"><div><p className="text-xs font-semibold">{activity}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{activityOrders.length} jornada{activityOrders.length === 1 ? "" : "s"} · 1 profe cada {ACTIVITY_RULES[activity].ratio}</p></div><p className="font-display text-xl font-semibold">{currency.format(value)}</p></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(value ? 5 : 0, (value / maxActivity) * 100)}%` }} /></div></div>; })}</CardContent></Card>
      <div className="space-y-5"><Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Resultado operativo</CardTitle></CardHeader><CardContent className="pb-5"><div className="rounded-2xl bg-sidebar p-5 text-sidebar-foreground"><p className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">Cobrado menos liquidaciones</p><p className="mt-2 font-display text-4xl font-semibold text-sidebar-primary">{currency.format(collected - payouts)}</p><p className="mt-2 text-[10px] text-sidebar-foreground/50">No incluye costos externos no registrados.</p></div><div className="mt-4 space-y-3 text-xs"><div className="flex justify-between"><span className="text-muted-foreground">Cobranzas</span><span className="font-semibold text-success">+{currency.format(collected)}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Liquidaciones</span><span className="font-semibold text-destructive">−{currency.format(payouts)}</span></div><div className="flex justify-between border-t pt-3"><span className="text-muted-foreground">Costo de cuadrilla pendiente</span><span>{currency.format(data.assignments.filter((item) => !item.settled).reduce((sum, item) => sum + item.amount, 0))}</span></div></div></CardContent></Card>
      <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Pulso de la operación</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-3 pb-5"><div className="rounded-xl bg-secondary p-4"><Waves className="size-4 text-secondary-foreground" /><p className="mt-3 font-display text-3xl font-semibold">{data.orders.filter((order) => order.seaStatus === "apto").length}</p><p className="text-[10px] text-muted-foreground">Jornadas con mar apto</p></div><div className="rounded-xl bg-warning-soft p-4"><ActivityIcon className="size-4 text-warning" /><p className="mt-3 font-display text-3xl font-semibold">{data.orders.filter((order) => order.seaStatus === "pendiente").length}</p><p className="text-[10px] text-muted-foreground">Partes pendientes</p></div></CardContent></Card></div></div>
  </div>;
}
