import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarDays,
  CircleDollarSign,
  ClipboardCheck,
  FilePlus2,
  PackageCheck,
  ShieldCheck,
  Users,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrderCard } from "@/components/app/order-card";
import { PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getBalance, getCrewRequirements } from "@/lib/business";
import { currency, formatDate, roleLabels } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/")({
  component: DashboardPage,
  head: () => pageHead("Panel general", "Jornadas, mar, equipo, cuadrillas y cobranzas de Sudestada en una sola vista."),
});

function DashboardPage() {
  const { data, profile } = useVisibleData();
  const upcoming = data.orders.filter((order) => !["liquidada", "suspendida"].includes(order.status));
  const nextOrder = upcoming[0];
  const nextGroup = data.groups.find((group) => group.id === nextOrder?.groupId);
  const collected = data.movements.filter((item) => item.type === "cobro").reduce((sum, item) => sum + item.amount, 0);
  const pending = data.orders.reduce((sum, order) => sum + getBalance(order, data.movements), 0);
  const availableBoards = data.inventory.filter((item) => item.category === "Tabla" && item.status === "disponible").length;
  const unsettled = data.assignments.filter((item) => !item.settled).reduce((sum, item) => sum + item.amount, 0);

  if (profile.role === "equipo") {
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow="Inventario al día" title={`Hola, ${profile.fullName.split(" ")[0]}`} description="Estado del equipo, reservas por turno y reparaciones pendientes." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Tablas disponibles" value={String(availableBoards)} detail="Listas para reservar" icon={<Waves className="size-4" />} />
          <StatCard label="Trajes disponibles" value={String(data.inventory.filter((item) => item.category === "Traje" && item.status === "disponible").length)} detail="Todos los talles" icon={<PackageCheck className="size-4" />} />
          <StatCard label="Reservas activas" value={String(data.reservations.length)} detail="Equipo asignado a jornadas" icon={<CalendarDays className="size-4" />} />
          <StatCard label="Daños abiertos" value={String(data.damages.filter((item) => item.status !== "resuelto").length)} detail="Requieren seguimiento" icon={<ClipboardCheck className="size-4" />} tone="warning" />
        </div>
        <div className="mt-6"><Card className="py-0 shadow-soft"><CardHeader><CardTitle className="font-display text-2xl uppercase">Próximas salidas con equipo</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">{upcoming.slice(0, 4).map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} />)}</CardContent></Card></div>
      </div>
    );
  }

  if (profile.role === "profe") {
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow={profile.specialty ?? "Cuadrilla Sudestada"} title={`Hola, ${profile.fullName.split(" ")[0]}`} description="Tus próximas jornadas, horarios y liquidaciones." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard label="Jornadas asignadas" value={String(upcoming.length)} detail="En tu calendario" icon={<CalendarDays className="size-4" />} />
          <StatCard label="Próxima salida" value={nextOrder ? formatDate(nextOrder.date, { day: "numeric", month: "short", timeZone: "America/Argentina/Buenos_Aires" }) : "—"} detail={nextOrder?.startTime ?? "Sin asignaciones"} icon={<Waves className="size-4" />} />
          <StatCard label="Por liquidar" value={currency.format(unsettled)} detail="Antes de gastos" icon={<CircleDollarSign className="size-4" />} tone="success" />
        </div>
        <div className="mt-6 grid gap-3 lg:grid-cols-2">{upcoming.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} showResources={false} />)}</div>
      </div>
    );
  }

  if (profile.role === "responsable") {
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow="Seguimiento de tu grupo" title={`Hola, ${profile.fullName.split(" ")[0]}`} description="Consultá tus propuestas, próximas jornadas y lista de integrantes." />
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Propuestas" value={String(data.proposals.length)} detail="Consultas y presupuestos" icon={<FilePlus2 className="size-4" />} />
          <StatCard label="Jornadas" value={String(data.orders.length)} detail="De tus grupos" icon={<CalendarDays className="size-4" />} />
        </div>
        <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Tus próximas jornadas</h2>
        <div className="grid gap-3 lg:grid-cols-2">{upcoming.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} showResources={false} />)}</div>
      </div>
    );
  }

  return (
    <div className="animate-rise-in">
      <PageHeader
        eyebrow="Lunes 14 de diciembre · Temporada 2026"
        title={`Buenos días, ${profile.fullName.split(" ")[0]}`}
        description="Esto es lo que necesita tu atención antes de la próxima salida."
        actions={<Button asChild className="rounded-xl"><Link to="/propuestas"><FilePlus2 className="size-4" /> Nueva propuesta</Link></Button>}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Jornadas activas" value={String(upcoming.length)} detail="4 grupos esta semana" icon={<CalendarDays className="size-4" />} />
        <StatCard label="Participantes" value={String(upcoming.reduce((sum, order) => sum + order.participants, 0))} detail="En las próximas salidas" icon={<Users className="size-4" />} />
        <StatCard label="Cobrado" value={currency.format(collected)} detail="Ingresos registrados" icon={<CircleDollarSign className="size-4" />} tone="success" />
        <StatCard label="Saldo pendiente" value={currency.format(pending)} detail="De órdenes abiertas" icon={<CircleDollarSign className="size-4" />} tone="warning" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="font-display text-2xl font-semibold uppercase">Próximas jornadas</h2><p className="text-xs text-muted-foreground">Ordenadas por fecha y turno</p></div>
            <Button variant="ghost" size="sm" asChild className="text-primary"><Link to="/ordenes">Ver todas <ArrowRight className="size-4" /></Link></Button>
          </div>
          <div className="space-y-3">{upcoming.slice(0, 3).map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} />)}</div>
        </section>
        <aside className="space-y-4">
          {nextOrder ? (
            <Card className="overflow-hidden border-sidebar bg-sidebar py-0 text-sidebar-foreground shadow-soft">
              <CardContent className="p-5">
                <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-primary">Condición de salida</p><Waves className="size-5 text-sidebar-primary" /></div>
                <h3 className="mt-5 font-display text-3xl font-semibold uppercase">Próximo grupo</h3>
                <p className="mt-1 truncate text-sm text-sidebar-foreground/70">{nextGroup?.name}</p>
                <div className="my-5 rounded-xl bg-sidebar-accent p-4">
                  <StatusBadge status={nextOrder.seaStatus} />
                  <p className="mt-3 text-xs leading-relaxed text-sidebar-foreground/70">{nextOrder.seaNotes}</p>
                </div>
                <div className="flex items-center justify-between text-xs"><span>{formatDate(nextOrder.date)} · {nextOrder.startTime} hs</span><Link to="/ordenes/$id" params={{ id: nextOrder.id }} className="font-semibold text-sidebar-primary">Actualizar</Link></div>
              </CardContent>
            </Card>
          ) : null}
          <Card className="py-0 shadow-soft">
            <CardContent className="p-5">
              <div className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /><h3 className="text-sm font-semibold">Control de la próxima orden</h3></div>
              {nextOrder ? (
                <div className="mt-4 space-y-3">
                  {(() => {
                    const required = getCrewRequirements(nextOrder.participants, nextOrder.activity);
                    const assigned = data.assignments.filter((item) => item.orderId === nextOrder.id);
                    const paid = getBalance(nextOrder, data.movements) === 0;
                    return [
                      { label: `${assigned.filter((item) => item.role === "profe").length}/${required.instructors} profes asignados`, done: assigned.filter((item) => item.role === "profe").length >= required.instructors },
                      { label: `${assigned.filter((item) => item.role === "guardavida").length}/${required.lifeguards} guardavidas asignados`, done: assigned.filter((item) => item.role === "guardavida").length >= required.lifeguards },
                      { label: paid ? "Presupuesto cobrado" : "Saldo pendiente de cobro", done: paid },
                    ].map((item) => <div key={item.label} className="flex items-center gap-2 text-xs"><span className={item.done ? "size-2 rounded-full bg-success" : "size-2 rounded-full bg-warning"} /><span className="text-muted-foreground">{item.label}</span></div>);
                  })()}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
