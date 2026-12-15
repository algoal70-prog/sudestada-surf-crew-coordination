import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownToLine, CircleDollarSign, TrendingUp, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/app/access-denied";
import { PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getBalance, getOrderStatus, getPaid } from "@/lib/business";
import { currency, orderActivity, orderStatusLabels, orderTitle } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { ACTIVITIES } from "@/types";

export const Route = createFileRoute("/_authenticated/informes")({
  component: ReportsPage,
  head: () => pageHead("Informes", "Resultado por disciplina sobre jornadas cerradas: ingresos, costo de cuadrilla, desgaste de equipo y margen."),
});

function ReportsPage() {
  const { data, profile } = useVisibleData();
  const now = useNow();
  if (profile.role !== "coordinacion") return <AccessDenied />;
  const closed = data.orders.filter((order) => order.status === "cerrada");
  const internal = (activity: string, type: string) => data.movements.filter((item) => item.activity === activity && item.type === type).reduce((sum, item) => sum + item.amount, 0);
  const rows = ACTIVITIES.map((activity) => {
    const orders = closed.filter((order) => order.activity === activity);
    const income = orders.reduce((sum, order) => sum + order.total, 0);
    const crew = internal(activity, "costo_cuadrilla");
    const wear = internal(activity, "desgaste");
    return { activity, count: orders.length, participants: orders.reduce((sum, order) => sum + order.participants, 0), income, crew, wear, margin: income - crew - wear };
  });
  const total = rows.reduce((sum, row) => ({ income: sum.income + row.income, crew: sum.crew + row.crew, wear: sum.wear + row.wear, margin: sum.margin + row.margin }), { income: 0, crew: 0, wear: 0, margin: 0 });
  const max = Math.max(...rows.map((row) => row.income), 1);

  function exportCsv() {
    const lines = [
      ["orden", "titular", "disciplina", "fecha", "turno", "integrantes", "total", "cobrado", "saldo", "estado"],
      ...data.orders.map((order) => [order.code, orderTitle(order, data.groups.find((item) => item.id === order.groupId)), orderActivity(order), order.date, order.shift, String(order.participants), String(order.total), String(getPaid(order.id, data.movements)), String(getBalance(order, data.movements)), orderStatusLabels[getOrderStatus(order, now)]]),
    ];
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "informe-sudestada.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Informe descargado en CSV");
  }

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Solo lectura" title="Informes" description="La facturación interna se calcula solo sobre jornadas realizadas y cerradas." actions={<Button variant="outline" onClick={exportCsv} className="rounded-xl"><ArrowDownToLine className="size-4" /> Exportar CSV</Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ingresos" value={currency.format(total.income)} detail={`${closed.length} jornadas cerradas`} icon={<CircleDollarSign className="size-4" />} />
        <StatCard label="Costo de cuadrilla" value={currency.format(total.crew)} detail="Por horas reales" icon={<Users className="size-4" />} tone="warning" />
        <StatCard label="Desgaste" value={currency.format(total.wear)} detail="Tablas y trajes usados" icon={<Wrench className="size-4" />} />
        <StatCard label="Margen" value={currency.format(total.margin)} detail={total.income ? `${Math.round((total.margin / total.income) * 100)} % de los ingresos` : "Sin jornadas cerradas"} icon={<TrendingUp className="size-4" />} tone="success" />
      </div>
      <Card className="mt-6 py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Resultado por disciplina</CardTitle></CardHeader><CardContent className="space-y-5 pb-6">
        {rows.map((row) => (
          <div key={row.activity}>
            <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3"><div className="min-w-0"><p className="text-sm font-semibold">{row.activity}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{row.count} {row.count === 1 ? "jornada" : "jornadas"} · {row.participants} integrantes · cuadrilla {currency.format(row.crew)} · desgaste {currency.format(row.wear)}</p></div><div className="text-right"><p className="font-display text-xl font-semibold">{currency.format(row.income)}</p><p className="text-[11px] text-muted-foreground">margen {currency.format(row.margin)}</p></div></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${row.income ? Math.max(4, (row.income / max) * 100) : 0}%` }} /></div>
          </div>
        ))}
      </CardContent></Card>
    </div>
  );
}
