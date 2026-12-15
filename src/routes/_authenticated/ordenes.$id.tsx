import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  PackageCheck,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/primitives";
import { MemberDialog, MovementDialog, SeaStatusDialog } from "@/components/app/order-dialogs";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getBalance, getCollected, getCrewRequirements, getOrderShortages } from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import { downloadOrderCalendar, shareOrderByWhatsApp } from "@/lib/export";
import { pageHead } from "@/lib/head";
import type { OrderStatus } from "@/types";

export const Route = createFileRoute("/_authenticated/ordenes/$id")({
  component: OrderDetailPage,
  head: () => pageHead("Orden de jornada", "Preparación, recursos, integrantes, mar, cobranzas y liquidación de una jornada de surf."),
});

const nextStatuses: Partial<Record<OrderStatus, OrderStatus>> = {
  borrador: "confirmada",
  confirmada: "lista",
  lista: "realizada",
  realizada: "rendida",
  rendida: "liquidada",
};
const nextLabels: Partial<Record<OrderStatus, string>> = {
  borrador: "Confirmar jornada",
  confirmada: "Marcar lista para salir",
  lista: "Marcar como realizada",
  realizada: "Rendir jornada",
  rendida: "Liquidar y cerrar",
};

function OrderDetailPage() {
  const { id } = Route.useParams();
  const { data, profile, allocateOrder, updateOrderStatus, settleAssignment } = useVisibleData();
  const [working, setWorking] = useState(false);
  const order = data.orders.find((item) => item.id === id);
  if (!order) return <EmptyState title="Jornada no disponible" description="No existe o tu rol no tiene acceso a esta orden." action={<Button asChild><Link to="/ordenes">Volver</Link></Button>} />;
  const group = data.groups.find((item) => item.id === order.groupId);
  const requirements = getCrewRequirements(order.participants, order.activity);
  const assignments = data.assignments.filter((item) => item.orderId === order.id);
  const reservations = data.reservations.filter((item) => item.orderId === order.id);
  const orderItems = data.inventory.filter((item) => reservations.some((reservation) => reservation.itemId === item.id));
  const members = data.members.filter((item) => item.orderId === order.id);
  const movements = data.movements.filter((item) => item.orderId === order.id);
  const shortages = getOrderShortages(order, data);
  const balance = getBalance(order, data.movements);
  const next = nextStatuses[order.status];
  const canSeeResources = ["coordinacion", "equipo"].includes(profile.role);
  const unsettled = assignments.filter((item) => !item.settled);
  const blockedReason = next === "lista" && (shortages.length > 0 || ["pendiente", "suspendido"].includes(order.seaStatus))
    ? shortages[0] ?? "Coordinación debe evaluar el mar"
    : next === "liquidada" && (balance > 0 || unsettled.length > 0)
      ? balance > 0 ? "Todavía hay saldo pendiente" : "Hay cuadrilla sin liquidar"
      : null;

  async function allocate() {
    setWorking(true);
    try {
      const result = await allocateOrder(order.id);
      if (result.length) toast.warning(`Asignación parcial: faltan ${result.join(", ")}`);
      else toast.success("Equipo y cuadrilla completos para este turno");
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo asignar"); }
    finally { setWorking(false); }
  }

  async function advance() {
    if (!next || blockedReason) return;
    setWorking(true);
    try { await updateOrderStatus(order.id, next); toast.success(`Jornada actualizada: ${next}`); }
    catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo actualizar"); }
    finally { setWorking(false); }
  }

  async function settle(assignmentId: string) {
    try { await settleAssignment(assignmentId); toast.success("Liquidación registrada en el historial"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo liquidar"); }
  }

  return (
    <div className="animate-rise-in">
      <Link to="/ordenes" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Volver a órdenes</Link>
      <PageHeader eyebrow={`${order.code} · ${order.shift}`} title={group?.name ?? "Orden de jornada"} description={`${order.activity} · ${formatDate(order.date)} · ${order.startTime} hs`} actions={<><Button variant="outline" size="icon" aria-label="Descargar calendario" onClick={() => downloadOrderCalendar(order, group)} className="rounded-xl"><Download className="size-4" /></Button>{profile.role !== "equipo" && profile.role !== "profe" ? <Button variant="outline" size="icon" aria-label="Compartir por WhatsApp" onClick={() => shareOrderByWhatsApp(order, group)} className="rounded-xl"><Share2 className="size-4" /></Button> : null}<StatusBadge status={order.status} /></>} />

      {profile.role === "coordinacion" && next ? <div className="mb-5 flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold">Siguiente paso: {nextLabels[order.status]}</p><p className={blockedReason ? "mt-1 flex items-center gap-1 text-xs text-warning" : "mt-1 text-xs text-muted-foreground"}>{blockedReason ?? "Los controles necesarios están completos."}</p></div><Button onClick={advance} disabled={working || Boolean(blockedReason)} className="rounded-xl"><Check className="size-4" />{nextLabels[order.status]}</Button></div> : null}

      <Tabs defaultValue="resumen" className="gap-5">
        <TabsList className="grid h-auto w-full grid-cols-4 rounded-xl bg-muted p-1"><TabsTrigger value="resumen" className="rounded-lg text-[11px] sm:text-xs">Resumen</TabsTrigger><TabsTrigger value="recursos" className="rounded-lg text-[11px] sm:text-xs">Recursos</TabsTrigger><TabsTrigger value="integrantes" className="rounded-lg text-[11px] sm:text-xs">Integrantes</TabsTrigger><TabsTrigger value="rendicion" className="rounded-lg text-[11px] sm:text-xs">Rendición</TabsTrigger></TabsList>
        <TabsContent value="resumen" className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
            <div className="space-y-5">
              <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Ficha de la jornada</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-5 pb-5 sm:grid-cols-3"><div><CalendarDays className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Fecha y horario</p><p className="mt-1 text-sm font-semibold">{formatDate(order.date)}</p><p className="text-xs text-muted-foreground">{order.startTime}–{order.endTime} hs</p></div><div><Users className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Participantes</p><p className="mt-1 text-sm font-semibold">{order.participants} personas</p><p className="text-xs text-muted-foreground">{group?.ageRange}</p></div><div><Waves className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Bloques</p><p className="mt-1 text-sm font-semibold">{order.blocks} · {order.activity}</p></div><div className="col-span-2 sm:col-span-3"><p className="text-[10px] uppercase text-muted-foreground">Punto de encuentro</p><p className="mt-1 text-sm font-semibold">{order.meetingPoint}</p></div></CardContent></Card>
              {canSeeResources ? <Card className={shortages.length ? "border-warning/30 bg-warning-soft py-0" : "border-success/30 bg-success-soft py-0"}><CardContent className="flex gap-3 p-4"><div className={shortages.length ? "text-warning" : "text-success"}>{shortages.length ? <AlertTriangle className="size-5" /> : <CheckCircle2 className="size-5" />}</div><div><p className={shortages.length ? "text-sm font-semibold text-warning" : "text-sm font-semibold text-success"}>{shortages.length ? "La orden todavía no está lista" : "Equipo y cuadrilla completos"}</p><p className={shortages.length ? "mt-1 text-xs text-warning/80" : "mt-1 text-xs text-success/80"}>{shortages.length ? shortages.join(" · ") : "Los recursos están reservados para este turno."}</p></div></CardContent></Card> : null}
            </div>
            <div className="space-y-5">
              <Card className="overflow-hidden border-sidebar bg-sidebar py-0 text-sidebar-foreground"><CardContent className="p-5"><div className="flex items-center justify-between"><Waves className="size-5 text-sidebar-primary" /><StatusBadge status={order.seaStatus} /></div><p className="mt-5 text-xs leading-relaxed text-sidebar-foreground/70">{order.seaNotes}</p>{profile.role === "coordinacion" ? <div className="mt-5"><SeaStatusDialog order={order} /></div> : null}</CardContent></Card>
              {profile.role !== "equipo" ? <Card className="py-0 shadow-soft"><CardContent className="p-5"><p className="text-xs text-muted-foreground">Presupuesto de la orden</p><p className="mt-1 font-display text-4xl font-semibold">{currency.format(order.total)}</p><div className="mt-4 flex justify-between border-t pt-3 text-xs"><span className="text-muted-foreground">Cobrado</span><span className="font-semibold text-success">{currency.format(getCollected(order.id, data.movements))}</span></div><div className="mt-2 flex justify-between text-xs"><span className="text-muted-foreground">Saldo</span><span className="font-semibold text-warning">{currency.format(balance)}</span></div></CardContent></Card> : null}
            </div>
          </div>
        </TabsContent>
        <TabsContent value="recursos">
          {canSeeResources ? <div className="space-y-5"><div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-display text-2xl uppercase">Asignación por turno</h2><p className="mt-1 text-xs text-muted-foreground">Evita repetir equipo o personas en el mismo turno.</p></div>{profile.role === "coordinacion" ? <Button onClick={allocate} disabled={working} className="rounded-xl"><Sparkles className="size-4" />{working ? "Asignando…" : "Completar recursos"}</Button> : null}</div>
            <div className="grid gap-5 lg:grid-cols-2"><Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="flex items-center gap-2 font-display text-2xl uppercase"><PackageCheck className="size-5 text-primary" /> Equipo reservado</CardTitle></CardHeader><CardContent className="pb-5"><div className="mb-4 grid grid-cols-2 gap-3"><div className="rounded-xl bg-secondary p-3"><p className="font-display text-3xl font-semibold">{orderItems.filter((item) => item.category === (order.activity === "SUP" ? "SUP" : "Tabla")).length}<span className="text-lg text-muted-foreground">/{order.participants}</span></p><p className="text-xs text-muted-foreground">{order.activity === "SUP" ? "Tablas SUP" : "Tablas"}</p></div><div className="rounded-xl bg-secondary p-3"><p className="font-display text-3xl font-semibold">{orderItems.filter((item) => item.category === "Traje").length}<span className="text-lg text-muted-foreground">/{order.participants}</span></p><p className="text-xs text-muted-foreground">Trajes</p></div></div><div className="max-h-72 space-y-2 overflow-y-auto">{orderItems.slice(0, 20).map((item) => <div key={item.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"><span>{item.assetCode} · {item.name}</span><span className="text-muted-foreground">{item.size}</span></div>)}{orderItems.length > 20 ? <p className="text-center text-xs text-muted-foreground">+ {orderItems.length - 20} unidades más</p> : null}{!orderItems.length ? <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay equipo asignado.</p> : null}</div></CardContent></Card>
            <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="flex items-center gap-2 font-display text-2xl uppercase"><ShieldCheck className="size-5 text-primary" /> Cuadrilla</CardTitle></CardHeader><CardContent className="pb-5"><div className="mb-4 flex gap-4 text-xs"><span>{assignments.filter((item) => item.role === "profe").length}/{requirements.instructors} profes</span><span>{assignments.filter((item) => item.role === "guardavida").length}/{requirements.lifeguards} guardavidas</span></div><div className="space-y-2">{assignments.map((assignment) => { const member = data.crew.find((item) => item.id === assignment.crewMemberId); return <div key={assignment.id} className="flex items-center gap-3 rounded-xl border p-3"><div className="flex size-9 items-center justify-center rounded-full bg-secondary font-display text-lg font-semibold">{member?.fullName.charAt(0)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{member?.fullName}</p><p className="truncate text-[11px] capitalize text-muted-foreground">{assignment.role} · {member?.specialties.join(", ")}</p></div><p className="text-xs font-semibold">{currency.format(assignment.amount)}</p></div>; })}{!assignments.length ? <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay cuadrilla asignada.</p> : null}</div></CardContent></Card></div></div> : <EmptyState title="Recursos gestionados por coordinación" description="Tu rol muestra el estado de la jornada, pero no el detalle del inventario ni de toda la cuadrilla." />}
        </TabsContent>
        <TabsContent value="integrantes"><Card className="py-0 shadow-soft"><CardHeader className="flex-row items-center justify-between pt-5"><div><CardTitle className="font-display text-2xl uppercase">Lista nominal</CardTitle><p className="mt-1 text-xs text-muted-foreground">{members.length} cargados de {order.participants} participantes</p></div>{["coordinacion", "responsable"].includes(profile.role) ? <MemberDialog orderId={order.id} /> : null}</CardHeader><CardContent className="pb-5">{members.length ? <div className="divide-y">{members.map((member) => <div key={member.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"><div className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-bold">{member.fullName.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div className="flex-1"><p className="text-sm font-semibold">{member.fullName}</p><p className="text-[11px] text-muted-foreground">{member.age} años · {member.experience}</p>{member.medicalNotes ? <p className="mt-1 text-[11px] text-warning">{member.medicalNotes}</p> : null}</div><span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">Traje {member.wetsuitSize}</span></div>)}</div> : <EmptyState title="Lista todavía vacía" description="Sumá integrantes con edad y talle para preparar la jornada." />}</CardContent></Card></TabsContent>
        <TabsContent value="rendicion"><div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><Card className="py-0 shadow-soft"><CardHeader className="flex-row items-center justify-between pt-5"><CardTitle className="font-display text-2xl uppercase">Movimientos</CardTitle>{profile.role === "coordinacion" ? <MovementDialog order={order} /> : null}</CardHeader><CardContent className="pb-5"><div className="divide-y">{movements.map((movement) => <div key={movement.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{movement.concept}</p><p className="mt-0.5 text-[11px] capitalize text-muted-foreground">{movement.type} · {movement.method} · {formatDate(movement.date)}</p></div><p className={movement.direction === "entrada" ? "text-sm font-semibold text-success" : movement.direction === "salida" ? "text-sm font-semibold text-destructive" : "text-sm font-semibold"}>{movement.direction === "salida" ? "−" : movement.direction === "entrada" ? "+" : ""}{currency.format(movement.amount)}</p></div>)}{!movements.length ? <p className="py-8 text-center text-sm text-muted-foreground">No hay movimientos registrados.</p> : null}</div><p className="mt-3 rounded-xl bg-muted p-3 text-[11px] text-muted-foreground">Los movimientos no se borran. Las correcciones se cargan como ajustes.</p></CardContent></Card>
        <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Liquidación de cuadrilla</CardTitle></CardHeader><CardContent className="pb-5"><div className="space-y-3">{assignments.map((assignment) => { const member = data.crew.find((item) => item.id === assignment.crewMemberId); return <div key={assignment.id} className="rounded-xl border p-3"><div className="flex items-center justify-between gap-2"><div><p className="text-sm font-semibold">{member?.fullName}</p><p className="text-[11px] capitalize text-muted-foreground">{assignment.role}</p></div><p className="text-sm font-semibold">{currency.format(assignment.amount)}</p></div>{profile.role === "coordinacion" ? <Button variant={assignment.settled ? "outline" : "default"} size="sm" disabled={assignment.settled} onClick={() => void settle(assignment.id)} className="mt-3 w-full rounded-lg">{assignment.settled ? <><Check className="size-3" /> Liquidado</> : "Registrar liquidación"}</Button> : <p className={assignment.settled ? "mt-2 text-xs text-success" : "mt-2 text-xs text-warning"}>{assignment.settled ? "Liquidado" : "Pendiente"}</p>}</div>; })}{!assignments.length ? <p className="text-sm text-muted-foreground">No hay asignaciones para liquidar.</p> : null}</div></CardContent></Card></div></TabsContent>
      </Tabs>
    </div>
  );
}
