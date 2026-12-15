import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, CalendarDays, CircleDollarSign, ClipboardCheck, FilePlus2, HandCoins, PackageCheck, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { NewProposalDialog } from "@/components/app/new-proposal-dialog";
import { OrderCard } from "@/components/app/order-card";
import { ShiftBoard } from "@/components/app/shift-board";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getBalance, getDraftSettlements, getOrderStatus, getProposalStatus, isActiveOrder, isLatestVersion, toDateKey } from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/inicio")({
  component: DashboardPage,
  head: () => pageHead("Panel general", "Órdenes vigentes, faltantes, alertas del mar, señas pendientes y cierres de Sudestada en una sola vista."),
});

function DashboardPage() {
  const { data, profile } = useVisibleData();
  const now = useNow();
  const active = data.orders.filter(isActiveOrder).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  const firstName = profile.fullName.split(" ")[0];
  const cards = (orders = active, resources = false) => orders.length
    ? <div className="grid gap-3 lg:grid-cols-2">{orders.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} showResources={resources} />)}</div>
    : <EmptyState title="Sin órdenes vigentes" description="Cuando haya una orden confirmada va a aparecer acá." />;

  if (profile.role === "equipo") {
    const toCheck = active.filter((order) => getOrderStatus(order, now) === "realizada" && !order.returnChecked);
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow="Inventario al día" title={`Hola, ${firstName}`} description="Reservas por turno, devoluciones por controlar y reparaciones." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Tablas" value={String(data.inventory.filter((item) => item.category === "Tabla" && item.status === "disponible").length)} detail="En condiciones" icon={<Waves className="size-4" />} />
          <StatCard label="Trajes" value={String(data.inventory.filter((item) => item.category === "Traje" && item.status === "disponible").length)} detail="En condiciones" icon={<PackageCheck className="size-4" />} />
          <StatCard label="Por controlar" value={String(toCheck.length)} detail="Devoluciones pendientes" icon={<ClipboardCheck className="size-4" />} tone="warning" />
          <StatCard label="En reparación" value={String(data.damages.filter((item) => item.status === "en_reparacion").length)} detail="Fuera de reserva" icon={<AlertTriangle className="size-4" />} />
        </div>
        <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Órdenes con equipo reservado</h2>
        {cards(active, true)}
      </div>
    );
  }

  if (profile.role === "profe") {
    const drafts = getDraftSettlements(data);
    const pending = active.filter((order) => getOrderStatus(order, now) === "realizada");
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow={profile.specialty ?? "Cuadrilla Sudestada"} title={`Hola, ${firstName}`} description="Tus turnos, los presentes y horas que te falta cargar y tu liquidación." />
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Turnos" value={String(active.length)} detail="Asignados" icon={<CalendarDays className="size-4" />} />
          <StatCard label="Por cerrar" value={String(pending.length)} detail="Cargá presentes y horas" icon={<ClipboardCheck className="size-4" />} tone="warning" />
          <StatCard label="En borrador" value={currency.format(drafts.reduce((sum, item) => sum + item.total, 0))} detail="Próxima liquidación" icon={<HandCoins className="size-4" />} tone="success" />
        </div>
        <h2 className="mb-3 mt-8 font-display text-2xl font-semibold uppercase">Mis turnos</h2>
        {cards()}
      </div>
    );
  }

  if (profile.role === "responsable") {
    const open = data.proposals.filter((item) => isLatestVersion(item, data.proposals) && ["presupuestada", "aprobada_sin_sena", "cambios_pedidos", "solicitud"].includes(getProposalStatus(item, now)));
    return (
      <div className="animate-rise-in">
        <PageHeader eyebrow="Seguimiento de tu grupo" title={`Hola, ${firstName}`} description="Revisá tu presupuesto, prepará la lista y dejá todo listo para disfrutar la jornada." actions={<NewProposalDialog />} />
        {open.length ? <div className="mb-8 grid gap-3 lg:grid-cols-2">{open.map((proposal) => <Link key={proposal.id} to="/propuestas/$id" params={{ id: proposal.id }} className="group block rounded-2xl border bg-card p-4 shadow-soft"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{proposal.activity} · {proposal.participants} integrantes</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(proposal.requestedDate)} · {proposal.shift}</p></div><StatusBadge status={getProposalStatus(proposal, now)} kind="proposal" /></div><p className="mt-3 flex items-center justify-between font-display text-2xl font-semibold">{currency.format(proposal.total)}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" /></p></Link>)}</div> : null}
        <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Tus órdenes</h2>
        {cards()}
      </div>
    );
  }

  const attention = active.filter((order) => ["confirmada_faltantes", "en_alerta"].includes(order.status) || getOrderStatus(order, now) === "realizada");
  const waiting = data.proposals.filter((item) => isLatestVersion(item, data.proposals) && getProposalStatus(item, now) === "aprobada_sin_sena");
  const pending = data.orders.reduce((sum, order) => sum + getBalance(order, data.movements), 0);
  const today = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(now);
  const todayKey = toDateKey(now);
  const todaySlots = [...new Map(active.filter((order) => order.date === todayKey).map((order) => [order.shift, { date: order.date, shift: order.shift }])).values()];
  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow={today} title={`Hola, ${firstName}`} description="Lo que necesita tu atención antes del próximo turno." actions={<Button asChild className="rounded-xl"><Link to="/propuestas"><FilePlus2 className="size-4" /> Solicitudes</Link></Button>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Órdenes vigentes" value={String(active.length)} detail={`${active.reduce((sum, order) => sum + order.participants, 0)} integrantes`} icon={<CalendarDays className="size-4" />} />
        <StatCard label="Por resolver" value={String(attention.length)} detail="Faltantes, alertas y cierres" icon={<AlertTriangle className="size-4" />} tone="warning" />
        <StatCard label="Esperan seña" value={String(waiting.length)} detail={currency.format(waiting.reduce((sum, item) => sum + item.depositAmount, 0))} icon={<HandCoins className="size-4" />} />
        <StatCard label="Saldo por cobrar" value={currency.format(pending)} detail="De órdenes confirmadas" icon={<CircleDollarSign className="size-4" />} tone="success" />
      </div>
      <div className="mt-6"><ShiftBoard slots={todaySlots} data={data} coordination title="Turnos de hoy" emptyText="Hoy no hay jornadas confirmadas. La pizarra queda lista para el próximo turno." /></div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.9fr)]">
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-2xl font-semibold uppercase">Necesitan atención</h2><Button variant="ghost" size="sm" asChild className="text-primary"><Link to="/ordenes">Ver todas <ArrowRight className="size-4" /></Link></Button></div>
          {attention.length ? <div className="space-y-3">{attention.map((order) => <OrderCard key={order.id} order={order} group={data.groups.find((group) => group.id === order.groupId)} data={data} />)}</div> : <Card className="border-success/30 bg-success-soft py-0"><CardContent className="p-5 text-sm text-success">Todas las órdenes vigentes tienen equipo, cuadrilla y mar en orden.</CardContent></Card>}
        </section>
        <aside>
          <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Aprobadas sin seña</h2>
          <div className="space-y-3">
            {waiting.map((proposal) => <Link key={proposal.id} to="/propuestas/$id" params={{ id: proposal.id }} className="block rounded-2xl border bg-card p-4 shadow-soft"><p className="text-sm font-semibold">{data.groups.find((group) => group.id === proposal.groupId)?.name}</p><p className="mt-1 text-xs text-muted-foreground">{proposal.activity} · {formatDate(proposal.requestedDate)} · {proposal.shift}</p><p className="mt-2 font-display text-xl font-semibold">Seña {currency.format(proposal.depositAmount)}</p></Link>)}
            {!waiting.length ? <p className="rounded-2xl border border-dashed p-4 text-sm text-muted-foreground">Ningún presupuesto aprobado espera seña.</p> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
