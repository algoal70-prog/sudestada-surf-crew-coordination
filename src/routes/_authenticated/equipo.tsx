import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Check, PackageCheck, Plus, Search, Wrench, Waves } from "lucide-react";
import { toast } from "sonner";
import { AccessDenied } from "@/components/app/access-denied";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useVisibleData } from "@/hooks/use-visible-data";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/equipo")({
  component: EquipmentPage,
  head: () => pageHead("Equipo e inventario", "Inventario finito, reservas por turno y seguimiento de daños del equipo de Sudestada."),
});

function DamageDialog() {
  const { data, reportDamage } = useVisibleData();
  const [open, setOpen] = useState(false);
  const [itemId, setItemId] = useState(data.inventory[0]?.id ?? "");
  const [orderId, setOrderId] = useState("");
  const [description, setDescription] = useState("");
  const [estimatedCost, setEstimatedCost] = useState(0);
  const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await reportDamage({ itemId, orderId: orderId || null, description, estimatedCost: Number(estimatedCost) });
      toast.success("Daño informado y equipo retirado de disponibilidad");
      setOpen(false);
      setDescription("");
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo informar"); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button className="rounded-xl"><Plus className="size-4" /> Informar daño</Button></DialogTrigger><DialogContent className="rounded-2xl"><DialogHeader><DialogTitle className="font-display text-3xl uppercase">Informar un daño</DialogTitle><DialogDescription>El equipo queda fuera de servicio hasta resolver el reporte.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="space-y-2"><Label>Equipo</Label><select required value={itemId} onChange={(event) => setItemId(event.target.value)} className="h-11 w-full rounded-md border bg-background px-3 text-sm">{data.inventory.map((item) => <option key={item.id} value={item.id}>{item.assetCode} · {item.name} · {item.size}</option>)}</select></div><div className="space-y-2"><Label>Orden relacionada (opcional)</Label><select value={orderId} onChange={(event) => setOrderId(event.target.value)} className="h-11 w-full rounded-md border bg-background px-3 text-sm"><option value="">Sin orden relacionada</option>{data.orders.map((order) => <option key={order.id} value={order.id}>{order.code}</option>)}</select></div><div className="space-y-2"><Label>Descripción del daño</Label><Textarea required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Qué se dañó, gravedad y si falta alguna parte…" /></div><div className="space-y-2"><Label>Costo estimado de reparación ARS</Label><Input type="number" min="0" value={estimatedCost} onChange={(event) => setEstimatedCost(Number(event.target.value))} /></div><Button type="submit" disabled={saving} className="w-full rounded-xl">{saving ? "Guardando…" : "Informar y retirar de uso"}</Button></form></DialogContent></Dialog>;
}

function EquipmentPage() {
  const { data, profile, updateDamageStatus } = useVisibleData();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("todas");
  const items = useMemo(() => data.inventory.filter((item) => `${item.assetCode} ${item.name} ${item.size}`.toLowerCase().includes(search.toLowerCase()) && (category === "todas" || item.category === category)), [data.inventory, search, category]);
  if (!["coordinacion", "equipo"].includes(profile.role)) return <AccessDenied />;
  const activeDamages = data.damages.filter((item) => item.status !== "resuelto");

  return <div className="animate-rise-in"><PageHeader eyebrow="Cada unidad cuenta" title="Equipo" description="Disponibilidad real, reservas por turno y reparaciones." actions={<DamageDialog />} />
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Disponibles" value={String(data.inventory.filter((item) => item.status === "disponible").length)} detail={`de ${data.inventory.length} unidades`} icon={<PackageCheck className="size-4" />} tone="success" /><StatCard label="Reservados" value={String(data.reservations.length)} detail="En jornadas cargadas" icon={<Waves className="size-4" />} /><StatCard label="En mantenimiento" value={String(data.inventory.filter((item) => item.status === "mantenimiento").length)} detail="No reservables" icon={<Wrench className="size-4" />} /><StatCard label="Daños abiertos" value={String(activeDamages.length)} detail="Requieren seguimiento" icon={<AlertTriangle className="size-4" />} tone="warning" /></div>
    <div className="grid gap-6 xl:grid-cols-[1.45fr_0.75fr]"><section><div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar código, tipo o talle…" className="h-10 bg-card pl-9" /></div><select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm"><option value="todas">Todas las categorías</option><option>Tabla</option><option>Traje</option><option>SUP</option><option>Accesorio</option></select></div>
      <Card className="overflow-hidden py-0 shadow-soft"><div className="hidden grid-cols-[0.65fr_1.3fr_0.55fr_0.65fr] gap-3 border-b bg-muted/60 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid"><span>Código</span><span>Equipo</span><span>Talle</span><span>Estado</span></div><div className="max-h-[660px] divide-y overflow-y-auto">{items.map((item) => { const reservation = data.reservations.find((itemReservation) => itemReservation.itemId === item.id); const order = data.orders.find((itemOrder) => itemOrder.id === reservation?.orderId); return <div key={item.id} className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-[0.65fr_1.3fr_0.55fr_0.65fr] sm:items-center sm:gap-3"><p className="text-xs font-bold text-primary">{item.assetCode}</p><div><p className="text-xs font-semibold">{item.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{item.condition}{order ? ` · ${order.code}` : ""}</p></div><p className="text-xs">{item.size}</p><span className={item.status === "disponible" ? "w-fit rounded-full bg-success-soft px-2 py-1 text-[10px] font-semibold capitalize text-success" : item.status === "dañado" ? "w-fit rounded-full bg-destructive/10 px-2 py-1 text-[10px] font-semibold capitalize text-destructive" : "w-fit rounded-full bg-warning-soft px-2 py-1 text-[10px] font-semibold capitalize text-warning"}>{item.status}</span></div>; })}{!items.length ? <EmptyState title="Sin resultados" description="Probá con otro código o categoría." /> : null}</div></Card></section>
      <aside className="space-y-5"><Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Daños y reparaciones</CardTitle></CardHeader><CardContent className="space-y-3 pb-5">{data.damages.map((damage) => { const item = data.inventory.find((candidate) => candidate.id === damage.itemId); return <div key={damage.id} className="rounded-xl border p-3"><div className="flex items-center justify-between"><p className="text-xs font-bold text-primary">{item?.assetCode}</p><span className="text-[10px] capitalize text-muted-foreground">{damage.status.replace("_", " ")}</span></div><p className="mt-2 text-xs leading-relaxed">{damage.description}</p><div className="mt-2 flex justify-between text-[10px] text-muted-foreground"><span>{formatDate(damage.reportedAt)}</span><span>{currency.format(damage.estimatedCost)}</span></div>{damage.status !== "resuelto" ? <Button variant="outline" size="sm" className="mt-3 w-full rounded-lg" onClick={() => void updateDamageStatus(damage.id, "resuelto").then(() => toast.success("Equipo nuevamente disponible"))}><Check className="size-3" /> Marcar reparado</Button> : null}</div>; })}{!data.damages.length ? <p className="text-sm text-muted-foreground">No hay daños registrados.</p> : null}</CardContent></Card>
      <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Reservas por orden</CardTitle></CardHeader><CardContent className="space-y-3 pb-5">{data.orders.filter((order) => data.reservations.some((reservation) => reservation.orderId === order.id)).map((order) => <Link key={order.id} to="/ordenes/$id" params={{ id: order.id }} className="block rounded-xl bg-muted p-3"><p className="text-xs font-semibold">{order.code}</p><p className="mt-1 text-[11px] text-muted-foreground">{formatDate(order.date)} · {order.shift}</p><p className="mt-2 text-xs font-semibold text-primary">{data.reservations.filter((reservation) => reservation.orderId === order.id).length} unidades</p></Link>)}</CardContent></Card></aside></div>
  </div>;
}
