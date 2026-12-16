import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Check, PackageCheck, Search, Waves, Wind, Wrench } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { DamageDialog, ShiftSelect } from "@/components/app/dialogs";
import { act } from "@/components/app/form-dialog";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getItemStatus, getOrderStatus, toDateKey } from "@/lib/business";
import { currency, formatDate, itemStatusLabels, orderTitle } from "@/lib/format";
import { pageHead } from "@/lib/head";
import type { ItemDisplayStatus, Shift } from "@/types";

export const Route = createFileRoute("/_authenticated/equipo")({
  component: EquipmentPage,
  head: () => pageHead("Equipo e inventario", "Cupo de tablas, trajes y boyas por turno, devoluciones por controlar, daños y reparaciones."),
});

const TONES: Record<ItemDisplayStatus, string> = {
  secando: "bg-info-soft text-primary",
  disponible: "bg-success-soft text-success",
  reservado: "bg-warning-soft text-warning",
  en_uso: "bg-secondary text-secondary-foreground",
  en_reparacion: "bg-accent/20 text-foreground",
  baja: "bg-muted text-muted-foreground",
};

function EquipmentPage() {
  const { data, profile, repairDamage, retireItem, setItemDrying, confirmReturn } = useVisibleData();
  const now = useNow();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("todas");
  const [slot, setSlot] = useState<{ date: string; shift: Shift }>(() => {
    const today = toDateKey(new Date());
    const next = [...data.reservations].filter((item) => item.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
    return { date: next?.date ?? today, shift: next?.shift ?? "Mañana" };
  });
  const rows = useMemo(
    () => data.inventory.map((item) => ({ item, status: getItemStatus(item, data.reservations, now, slot) })),
    [data.inventory, data.reservations, now, slot],
  );
  if (!["coordinacion", "equipo"].includes(profile.role)) return <AccessDenied />;
  const visible = rows.filter(({ item }) => `${item.assetCode} ${item.name} ${item.size}`.toLowerCase().includes(search.toLowerCase()) && (category === "todas" || item.category === category));
  const quota = [...new Map(rows.map(({ item }) => [`${item.category}|${item.size}`, item])).values()].map((sample) => {
    const group = rows.filter(({ item }) => item.category === sample.category && item.size === sample.size);
    const usable = group.filter(({ status }) => status !== "en_reparacion" && status !== "baja" && status !== "secando");
    return { label: `${sample.category === "Traje" ? "Trajes" : sample.name} ${sample.size}`, total: usable.length, free: usable.filter(({ status }) => status === "disponible").length };
  });
  const toCheck = data.orders.filter((order) => getOrderStatus(order, now) === "realizada" && !order.returnChecked);
  const openDamages = data.damages.filter((item) => item.status === "en_reparacion");

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Cada unidad cuenta" title="Equipo" description="El cupo se mira por turno: cada turno de cada fecha arranca con todo disponible." actions={<DamageDialog />} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Unidades" value={String(data.inventory.filter((item) => item.status !== "baja").length)} detail="En el inventario" icon={<PackageCheck className="size-4" />} />
        <StatCard label="Reservadas" value={String(rows.filter(({ status }) => status === "reservado" || status === "en_uso").length)} detail="En el turno elegido" icon={<Waves className="size-4" />} tone="warning" />
        <StatCard label="Secándose" value={String(data.inventory.filter((item) => item.status === "secando").length)} detail="Sin daño · fuera de cupo" icon={<Wind className="size-4" />} />
        <StatCard label="En reparación" value={String(data.inventory.filter((item) => item.status === "en_reparacion").length)} detail="No se reservan" icon={<Wrench className="size-4" />} />
        <StatCard label="Por controlar" value={String(toCheck.length)} detail="Devoluciones pendientes" icon={<AlertTriangle className="size-4" />} tone="warning" />
      </div>

      <Card className="mb-6 py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Cupo del turno</CardTitle>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md"><label className="space-y-1 text-xs font-medium">Fecha<Input type="date" value={slot.date} onChange={(event) => setSlot({ ...slot, date: event.target.value })} /></label><label className="space-y-1 text-xs font-medium">Turno<ShiftSelect value={slot.shift} onChange={(shift) => setSlot({ ...slot, shift })} /></label></div>
      </CardHeader><CardContent className="grid grid-cols-2 gap-2 pb-5 sm:grid-cols-3 lg:grid-cols-5">
        {quota.map((row) => <div key={row.label} className={row.free === 0 ? "rounded-xl bg-accent/20 p-3" : "rounded-xl bg-muted p-3"}><p className="font-display text-2xl font-semibold">{row.free}<span className="text-sm text-muted-foreground">/{row.total}</span></p><p className="text-[11px] leading-tight text-muted-foreground">{row.label}{row.free === 0 ? " · sin cupo" : ""}</p></div>)}
      </CardContent></Card>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_0.75fr]">
        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar equipo" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar código, tipo o medida…" className="h-10 bg-card pl-9" /></div><select aria-label="Categoría" value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm"><option value="todas">Todo el equipo</option><option value="Tabla">Tablas</option><option value="SUP">SUP</option><option value="Traje">Trajes</option><option value="Chaleco">Chalecos</option><option value="Boya">Boyas</option><option value="Material">Material didáctico</option></select></div>
          <Card className="overflow-hidden py-0 shadow-soft"><div className="max-h-[620px] divide-y overflow-y-auto">
            {visible.map(({ item, status }) => (
              <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                <div className="min-w-0"><p className="truncate text-xs font-semibold"><span className="text-primary">{item.assetCode}</span> · {item.name} · {item.size}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{item.condition}</p></div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${TONES[status]}`}>{itemStatusLabels[status]}</span>
                  {item.status === "disponible" || item.status === "secando" ? <Button variant="outline" size="icon" className="size-7" aria-label={`${item.status === "secando" ? "Marcar seco" : "Poner a secar"} ${item.assetCode}`} title={item.status === "secando" ? "Marcar seco" : "Poner a secar"} onClick={() => void act(() => setItemDrying(item.id, item.status !== "secando"), item.status === "secando" ? "Equipo seco: vuelve al cupo" : "Equipo secándose: fuera del cupo, sin daño")}>{item.status === "secando" ? <Check className="size-3" /> : <Wind className="size-3" />}</Button> : null}
                  {item.status !== "baja" ? <Button variant="ghost" size="sm" className="h-7 px-2 text-[10px] text-muted-foreground" onClick={() => void act(() => retireItem(item.id), `${item.assetCode} dada de baja`)}>Dar de baja</Button> : null}
                </div>
              </div>
            ))}
            {!visible.length ? <EmptyState title="Sin resultados" description="Probá con otro código o categoría." /> : null}
          </div></Card>
        </section>
        <aside className="space-y-5">
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Devoluciones por controlar</CardTitle></CardHeader><CardContent className="space-y-3 pb-5">
            {toCheck.map((order) => <div key={order.id} className="rounded-xl border p-3"><Link to="/ordenes/$id" params={{ id: order.id }} className="text-xs font-semibold text-primary">{order.code} · {orderTitle(order, data.groups.find((group) => group.id === order.groupId))}</Link><p className="mt-1 text-[11px] text-muted-foreground">{formatDate(order.date)} · {order.shift} · {data.reservations.filter((item) => item.orderId === order.id).length} unidades</p><div className="mt-3 flex flex-wrap gap-2"><DamageDialog orderId={order.id} label="Daño" /><Button size="sm" className="rounded-lg" onClick={() => void act(() => confirmReturn(order.id), "Devolución controlada")}><Check className="size-3" /> Todo volvió</Button></div></div>)}
            {!toCheck.length ? <p className="text-sm text-muted-foreground">No hay jornadas realizadas esperando control.</p> : null}
          </CardContent></Card>
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Daños y reparaciones</CardTitle></CardHeader><CardContent className="space-y-3 pb-5">
            {[...openDamages, ...data.damages.filter((item) => item.status === "reparado")].map((damage) => { const item = data.inventory.find((candidate) => candidate.id === damage.itemId); return <div key={damage.id} className="rounded-xl border p-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-bold text-primary">{item?.assetCode} · {item?.size}</p><span className="text-[10px] text-muted-foreground">{damage.status === "reparado" ? "Reparado" : "En reparación"}</span></div><p className="mt-2 text-xs leading-relaxed">{damage.description}</p><div className="mt-2 flex justify-between text-[10px] text-muted-foreground"><span>{formatDate(damage.reportedAt)}</span><span>Reparación {currency.format(damage.repairCost)}</span></div>{damage.status === "en_reparacion" ? <Button variant="outline" size="sm" className="mt-3 w-full rounded-lg" onClick={() => void act(() => repairDamage(damage.id), "Reparado: vuelve a estar disponible")}><Check className="size-3" /> Marcar reparado</Button> : null}</div>; })}
            {!data.damages.length ? <p className="text-sm text-muted-foreground">No hay daños registrados.</p> : null}
          </CardContent></Card>
        </aside>
      </div>
    </div>
  );
}
