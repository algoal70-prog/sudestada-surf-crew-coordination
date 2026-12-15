import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, FilePlus2, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { OrderCard } from "@/components/app/order-card";
import { useVisibleData } from "@/hooks/use-visible-data";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/ordenes")({
  component: OrdersPage,
  head: () => pageHead("Órdenes de jornada", "Centro operativo de grupos, fechas, turnos, mar, equipo, cuadrillas y rendición."),
});

function OrdersPage() {
  const { data, profile } = useVisibleData();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("activas");
  const orders = useMemo(() => data.orders.filter((order) => {
    const group = data.groups.find((item) => item.id === order.groupId);
    const matches = `${order.code} ${group?.name} ${order.activity}`.toLowerCase().includes(search.toLowerCase());
    const statusMatches = filter === "todas" || (filter === "activas" ? !["liquidada", "suspendida"].includes(order.status) : order.status === filter);
    return matches && statusMatches;
  }), [data, search, filter]);

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="El centro de la operación" title={profile.role === "profe" ? "Mis jornadas" : "Órdenes de jornada"} description="Cada orden reúne grupo, mar, equipo, cuadrilla y números." actions={profile.role === "coordinacion" ? <Button asChild className="rounded-xl"><Link to="/propuestas"><FilePlus2 className="size-4" /> Desde una propuesta</Link></Button> : undefined} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Activas" value={String(data.orders.filter((item) => !["liquidada", "suspendida"].includes(item.status)).length)} detail="En preparación" icon={<CalendarDays className="size-4" />} />
        <StatCard label="Participantes" value={String(data.orders.reduce((sum, item) => sum + item.participants, 0))} detail="Todas las órdenes" icon={<Users className="size-4" />} />
        <StatCard label="Realizadas" value={String(data.orders.filter((item) => ["realizada", "rendida", "liquidada"].includes(item.status)).length)} detail="Para rendir o cerrar" icon={<CheckCircle2 className="size-4" />} tone="success" />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar orden, grupo o actividad…" className="h-10 bg-card pl-9" /></div><select value={filter} onChange={(event) => setFilter(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm"><option value="activas">Activas</option><option value="todas">Todas</option><option value="borrador">Borradores</option><option value="confirmada">Confirmadas</option><option value="lista">Listas</option><option value="realizada">Realizadas</option><option value="liquidada">Liquidadas</option><option value="suspendida">Suspendidas</option></select></div>
      {orders.length ? <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{orders.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} showResources={profile.role === "coordinacion" || profile.role === "equipo"} />)}</div> : <EmptyState title="No hay jornadas para mostrar" description="Cambiá el filtro o convertí una propuesta aceptada en una nueva orden." />}
    </div>
  );
}
