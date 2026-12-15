import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock3, ShieldCheck, Waves } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { HOURLY_RATE, getOrderStatus, isActiveOrder } from "@/lib/business";
import { currency, formatDate, orderActivity, orderTitle } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/cuadrillas")({
  component: CrewPage,
  head: () => pageHead("Cuadrillas", "Profes y guardavidas por especialidad, asignaciones por turno y horas reales cargadas."),
});

function CrewPage() {
  const { data, profile } = useVisibleData();
  const now = useNow();
  if (!["coordinacion", "profe"].includes(profile.role)) return <AccessDenied />;
  const crew = data.crew.filter((member) => member.active);
  const upcoming = data.assignments
    .map((assignment) => ({ assignment, order: data.orders.find((item) => item.id === assignment.orderId) }))
    .filter((row) => row.order && isActiveOrder(row.order))
    .sort((a, b) => (a.order?.date ?? "").localeCompare(b.order?.date ?? ""));
  const pendingHours = upcoming.filter((row) => row.order && getOrderStatus(row.order, now) === "realizada" && row.assignment.actualHours === null);
  const isLifeguard = (specialties: string[]) => specialties.includes("guardavidas");

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Las personas hacen la escuela" title={profile.role === "profe" ? "Mis turnos" : "Cuadrillas"} description={`Tarifa interna: ${currency.format(HOURLY_RATE.profe)} por hora como profe y ${currency.format(HOURLY_RATE.guardavida)} como guardavidas.`} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Profes" value={String(crew.length)} detail="Con especialidades combinadas" icon={<Waves className="size-4" />} />
        <StatCard label="Guardavidas" value={String(crew.filter((member) => isLifeguard(member.specialties)).length)} detail="Habilitados para cuidar el agua" icon={<ShieldCheck className="size-4" />} tone="success" />
        <StatCard label="Turnos asignados" value={String(upcoming.length)} detail="En órdenes vigentes" icon={<CalendarDays className="size-4" />} />
        <StatCard label="Horas sin cargar" value={String(pendingHours.length)} detail="De jornadas realizadas" icon={<Clock3 className="size-4" />} tone="warning" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <section>
          <h2 className="mb-3 font-display text-2xl font-semibold uppercase">{profile.role === "profe" ? "Mi perfil" : "Equipo"}</h2>
          {crew.length ? <div className="grid gap-3 sm:grid-cols-2">{crew.map((member) => { const next = upcoming.find((row) => row.assignment.crewMemberId === member.id)?.order; return (
            <Card key={member.id} className="py-0 shadow-soft"><CardContent className="p-4">
              <div className="flex items-center gap-3"><div className="flex size-11 items-center justify-center rounded-full bg-secondary font-display text-xl font-semibold text-secondary-foreground">{member.fullName.slice(-1)}</div><div className="min-w-0"><p className="truncate text-sm font-semibold">{member.fullName}</p><p className="text-[11px] text-muted-foreground">{isLifeguard(member.specialties) ? "Puede ir de profe o de guardavidas" : "Profe"}</p></div></div>
              <div className="mt-4 flex flex-wrap gap-1.5">{member.specialties.map((specialty) => <Badge key={specialty} variant="secondary" className="rounded-full text-[10px] capitalize">{specialty}</Badge>)}</div>
              <p className="mt-4 border-t pt-3 text-[11px] text-muted-foreground">{next ? <><span className="font-semibold text-foreground">Próximo turno:</span> {formatDate(next.date)} · {next.shift}</> : "Sin turnos asignados"}</p>
            </CardContent></Card>
          ); })}</div> : <EmptyState title="Sin perfil de cuadrilla" description="Tu usuario todavía no está vinculado a un profe." />}
        </section>
        <aside>
          <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Turnos asignados</h2>
          <Card className="py-0 shadow-soft"><CardContent className="divide-y p-0 px-4">
            {upcoming.map(({ assignment, order }) => { if (!order) return null; const member = data.crew.find((item) => item.id === assignment.crewMemberId); return (
              <Link key={assignment.id} to="/ordenes/$id" params={{ id: order.id }} className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3">
                <div className="min-w-0"><p className="truncate text-xs font-semibold">{member?.fullName} · {assignment.role === "guardavida" ? "guardavidas" : "profe"}</p><p className="mt-0.5 truncate text-[10px] text-muted-foreground">{formatDate(order.date)} · {order.shift} · {orderActivity(order)} · {orderTitle(order, data.groups.find((group) => group.id === order.groupId))}</p></div>
                <StatusBadge status={getOrderStatus(order, now)} />
                <ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </Link>
            ); })}
            {!upcoming.length ? <p className="py-6 text-center text-sm text-muted-foreground">Sin turnos en órdenes vigentes.</p> : null}
          </CardContent></Card>
        </aside>
      </div>
    </div>
  );
}
