import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownToLine, CircleDollarSign, TrendingUp, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/app/access-denied";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useVisibleData } from "@/hooks/use-visible-data";
import { fortnightLabel, fortnightOf } from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { buildMarginReport, marginReportCsv } from "@/lib/reports";

export const Route = createFileRoute("/_authenticated/informes")({
  component: ReportsPage,
  head: () => pageHead("Informes", "Margen por jornada cerrada: precio cobrado menos costo de cuadrilla y desgaste, con exportación conciliada."),
});

function ReportsPage() {
  const { data, profile } = useVisibleData();
  const [period, setPeriod] = useState("todas");
  if (profile.role !== "coordinacion") return <AccessDenied />;

  const periods = [...new Set(data.orders.filter((order) => order.status === "cerrada").map((order) => fortnightOf(order.date)))].sort().reverse();
  const rows = buildMarginReport(data, period);
  const total = rows.reduce((sum, row) => ({
    charged: sum.charged + row.charged,
    crew: sum.crew + row.crew,
    wear: sum.wear + row.wear,
    margin: sum.margin + row.margin,
  }), { charged: 0, crew: 0, wear: 0, margin: 0 });
  const activities = [...new Set(rows.map((row) => row.activity))].map((activity) => {
    const own = rows.filter((row) => row.activity === activity);
    return {
      activity,
      count: own.length,
      participants: own.reduce((sum, row) => sum + row.participants, 0),
      charged: own.reduce((sum, row) => sum + row.charged, 0),
      crew: own.reduce((sum, row) => sum + row.crew, 0),
      wear: own.reduce((sum, row) => sum + row.wear, 0),
      margin: own.reduce((sum, row) => sum + row.margin, 0),
    };
  });
  const max = Math.max(...activities.map((row) => row.charged), 1);

  function exportCsv() {
    const url = URL.createObjectURL(new Blob([marginReportCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `margen-sudestada-${period}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success(`${rows.length} ${rows.length === 1 ? "jornada exportada" : "jornadas exportadas"}`);
  }

  return (
    <div className="animate-rise-in">
      <PageHeader
        eyebrow="Solo lectura"
        title="Informes"
        description="Cobrado menos facturación interna, por jornada cerrada y quincena. El CSV repite exactamente estas filas."
        actions={<Button variant="outline" onClick={exportCsv} className="rounded-xl"><ArrowDownToLine className="size-4" /> Exportar CSV</Button>}
      />
      <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-soft">
        <label htmlFor="report-period" className="text-xs font-semibold">Período</label>
        <select id="report-period" value={period} onChange={(event) => setPeriod(event.target.value)} className="max-w-56 rounded-xl border bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-ring">
          <option value="todas">Todas las quincenas</option>
          {periods.map((item) => <option key={item} value={item}>{fortnightLabel(item)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Precio cobrado" value={currency.format(total.charged)} detail={`${rows.length} ${rows.length === 1 ? "jornada cerrada" : "jornadas cerradas"}`} icon={<CircleDollarSign className="size-4" />} />
        <StatCard label="Costo de cuadrilla" value={currency.format(total.crew)} detail="Por horas reales" icon={<Users className="size-4" />} tone="warning" />
        <StatCard label="Desgaste" value={currency.format(total.wear)} detail="Tablas y trajes usados" icon={<Wrench className="size-4" />} />
        <StatCard label="Margen" value={currency.format(total.margin)} detail={rows.length && total.charged > 0 ? `${Math.round((total.margin / total.charged) * 100)} % de lo cobrado` : "Sin datos aplicables"} icon={<TrendingUp className="size-4" />} tone="success" />
      </div>

      {rows.length ? (
        <>
          <Card className="mt-6 py-0 shadow-soft">
            <CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Resultado por disciplina</CardTitle></CardHeader>
            <CardContent className="space-y-5 pb-6">
              {activities.map((row) => (
                <div key={row.activity}>
                  <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                    <div className="min-w-0"><p className="text-sm font-semibold">{row.activity}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{row.count} {row.count === 1 ? "jornada" : "jornadas"} · {row.participants} integrantes · cuadrilla {currency.format(row.crew)} · desgaste {currency.format(row.wear)}</p></div>
                    <div className="text-right"><p className="font-display text-xl font-semibold">{currency.format(row.charged)}</p><p className="text-[11px] text-muted-foreground">margen {currency.format(row.margin)}</p></div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${row.charged ? Math.max(4, (row.charged / max) * 100) : 0}%` }} /></div>
                </div>
              ))}
            </CardContent>
          </Card>

          <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Jornadas incluidas</h2>
          <div className="space-y-3">
            {rows.map((row) => (
              <Card key={row.orderId} className="py-0 shadow-soft"><CardContent className="p-4">
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{row.code} · {row.title}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(row.date)} · {row.shift} · {row.activity}</p></div><p className="shrink-0 font-display text-lg font-semibold">{currency.format(row.margin)}</p></div>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">Cobrado {currency.format(row.charged)} − cuadrilla {currency.format(row.crew)} − desgaste {currency.format(row.wear)} = margen {currency.format(row.margin)}</p>
              </CardContent></Card>
            ))}
          </div>
        </>
      ) : <div className="mt-6"><EmptyState title="Sin datos aplicables" description="No hay jornadas cerradas en este período. No se calcula porcentaje ni promedio de margen." /></div>}
    </div>
  );
}
