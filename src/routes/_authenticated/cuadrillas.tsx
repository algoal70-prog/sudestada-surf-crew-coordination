import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, CircleDollarSign, ShieldCheck, Users, Waves } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useVisibleData } from "@/hooks/use-visible-data";
import { currency, formatDate, initials } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/cuadrillas")({
  component: CrewPage,
  head: () => pageHead("Cuadrillas", "Profes, guardavidas, especialidades, disponibilidad por turno y liquidaciones."),
});

function CrewPage() {
  const { data, profile } = useVisibleData();
  if (!["coordinacion", "profe"].includes(profile.role)) return <AccessDenied />;
  const activeCrew = data.crew.filter((member) => member.active);
  const unsettled = data.assignments.filter((assignment) => !assignment.settled);

  return <div className="animate-rise-in"><PageHeader eyebrow="Las personas hacen la escuela" title={profile.role === "profe" ? "Mi cuadrilla" : "Cuadrillas"} description={profile.role === "profe" ? "Tus compañeros asignados y el detalle de cada jornada." : "Especialidades, asignaciones y pagos pendientes por jornada."} />
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Profes activos" value={String(activeCrew.filter((member) => member.role === "profe").length)} detail="Todas las especialidades" icon={<Waves className="size-4" />} /><StatCard label="Guardavidas" value={String(activeCrew.filter((member) => member.role === "guardavida").length)} detail="Además de los profes" icon={<ShieldCheck className="size-4" />} tone="success" /><StatCard label="Asignaciones" value={String(data.assignments.length)} detail="En jornadas cargadas" icon={<CalendarDays className="size-4" />} /><StatCard label="Por liquidar" value={currency.format(unsettled.reduce((sum, item) => sum + item.amount, 0))} detail={`${unsettled.length} asignaciones`} icon={<CircleDollarSign className="size-4" />} tone="warning" /></div>
    <div className="grid gap-6 xl:grid-cols-[1.25fr_0.85fr]"><section><h2 className="mb-3 font-display text-2xl font-semibold uppercase">{profile.role === "profe" ? "Mi perfil operativo" : "Equipo de profesionales"}</h2>{activeCrew.length ? <div className="grid gap-3 sm:grid-cols-2">{activeCrew.map((member) => { const memberAssignments = data.assignments.filter((assignment) => assignment.crewMemberId === member.id); const next = memberAssignments.map((assignment) => data.orders.find((order) => order.id === assignment.orderId)).find(Boolean); return <Card key={member.id} className="py-0 shadow-soft"><CardContent className="p-4"><div className="flex items-center gap-3"><Avatar className="size-11"><AvatarFallback className="bg-secondary font-display text-lg font-semibold text-secondary-foreground">{initials(member.fullName)}</AvatarFallback></Avatar><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{member.fullName}</p><p className="mt-0.5 text-[11px] capitalize text-muted-foreground">{member.role} · {currency.format(member.dayRate)}</p></div><span className="size-2 rounded-full bg-success" /></div><div className="mt-4 flex flex-wrap gap-1.5">{member.specialties.map((specialty) => <Badge key={specialty} variant="secondary" className="rounded-full text-[10px] capitalize">{specialty}</Badge>)}</div><div className="mt-4 border-t pt-3 text-[11px] text-muted-foreground">{next ? <><span className="font-semibold text-foreground">Próxima:</span> {formatDate(next.date)} · {next.startTime} hs</> : "Sin próximas asignaciones"}</div></CardContent></Card>; })}</div> : <EmptyState title="Sin perfiles visibles" description="No hay profesionales asignados a tu usuario." />}</section>
      <aside><h2 className="mb-3 font-display text-2xl font-semibold uppercase">Próximas asignaciones</h2><Card className="py-0 shadow-soft"><CardContent className="divide-y p-0 px-4">{data.assignments.filter((assignment) => !assignment.settled).slice(0, 10).map((assignment) => { const order = data.orders.find((item) => item.id === assignment.orderId); const member = data.crew.find((item) => item.id === assignment.crewMemberId); if (!order) return null; return <Link key={assignment.id} to="/ordenes/$id" params={{ id: order.id }} className="group flex items-center gap-3 py-3"><div className="flex size-9 items-center justify-center rounded-xl bg-secondary text-secondary-foreground"><Users className="size-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{member?.fullName}</p><p className="mt-0.5 truncate text-[10px] text-muted-foreground">{order.code} · {formatDate(order.date)}</p></div><div className="text-right"><StatusBadge status={order.seaStatus} /><p className="mt-1 text-[10px] font-semibold">{currency.format(assignment.amount)}</p></div><ArrowRight className="size-3 text-muted-foreground transition-transform group-hover:translate-x-1" /></Link>; })}</CardContent></Card></aside></div>
  </div>;
}
