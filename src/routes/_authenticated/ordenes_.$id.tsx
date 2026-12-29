import { TestPaymentDialog } from "@/components/app/test-payment-dialog";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, CalendarDays, Check, CheckCircle2, Download, PackageCheck, RefreshCw, Share2, ShieldCheck, Users, Waves, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CancelDialog, ChangeDialog, DamageDialog, MemberDialog, MovementDialog, RescheduleDialog, SeaShiftDialog } from "@/components/app/dialogs";
import { act } from "@/components/app/form-dialog";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/primitives";
import { SafetyChecklist } from "@/components/app/safety-checklist";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import {
  ACTIVITY_RULES,
  boardSizeForWeight,
  getAlertDeadline,
  getBalance,
  getBlockSchedule,
  getCloseBlockers,
  getCrewRequirements,
  getOrderShortages,
  getOrderStatus,
  getPaid,
  getSeaStatus,
  getShortageDeadline,
  isActiveOrder,
} from "@/lib/business";
import { currency, formatDate, formatDateTime, movementTypeLabels, orderActivity, orderTitle } from "@/lib/format";
import { downloadOrderCalendar, shareOrderByWhatsApp } from "@/lib/export";
import { pageHead } from "@/lib/head";
import { WETSUIT_SIZES, type CrewAssignment } from "@/types";

export const Route = createFileRoute("/_authenticated/ordenes_/$id")({
  component: OrderDetailPage,
  head: () => pageHead("Orden de jornada", "Turno, estado del mar, equipo por integrante, cuadrilla, cancelación, reprogramación y cierre de una jornada."),
});

function HoursRow({ assignment, name, editable }: { assignment: CrewAssignment; name: string; editable: boolean }) {
  const { saveCrewHours } = useVisibleData();
  const [hours, setHours] = useState(String(assignment.actualHours ?? assignment.plannedHours));
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
      <div className="min-w-0"><p className="truncate text-sm font-semibold">{name}</p><p className="text-[11px] capitalize text-muted-foreground">{assignment.role === "guardavida" ? "guardavidas" : "profe"} · {assignment.plannedHours} h previstas · {assignment.actualHours === null ? "sin cargar" : `${assignment.actualHours} h reales`}</p></div>
      {editable ? (
        <form className="flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); void act(() => saveCrewHours(assignment.id, Number(hours)), "Horas reales guardadas"); }}>
          <Input aria-label={`Horas reales de ${name}`} type="number" step="0.5" min="0" max="12" value={hours} onChange={(event) => setHours(event.target.value)} className="h-9 w-20" />
          <Button type="submit" size="sm" variant="outline" className="rounded-lg">Guardar</Button>
        </form>
      ) : assignment.actualHours !== null ? <Check className="size-4 text-success" /> : null}
    </div>
  );
}

function OrderDetailPage() {
  const { id } = Route.useParams();
  const { data, profile, refreshOrder, refundAlertOrder, setAttendance, updateMemberSize, confirmReturn, closeOrder } = useVisibleData();
  const now = useNow();
  const order = data.orders.find((item) => item.id === id);
  if (!order) return <EmptyState title="Orden no disponible" description="No existe o tu rol no tiene acceso a esta orden." action={<Button asChild><Link to="/ordenes">Volver</Link></Button>} />;
  const group = data.groups.find((item) => item.id === order.groupId);
  const status = getOrderStatus(order, now);
  const active = isActiveOrder(order);
  const sea = getSeaStatus(order, data.seaReports);
  const seaReport = data.seaReports.find((item) => item.date === order.date && item.shift === order.shift);
  const requirements = getCrewRequirements(order.participants, order.activity, { extraLifeguards: order.extraLifeguards, kind: order.kind });
  const assignments = data.assignments.filter((item) => item.orderId === order.id);
  const reservations = data.reservations.filter((item) => item.orderId === order.id);
  const members = data.members.filter((item) => item.orderId === order.id);
  const movements = data.movements.filter((item) => item.orderId === order.id);
  const coordination = profile.role === "coordinacion";
  const canSeeResources = coordination || profile.role === "equipo";
  const shortages = canSeeResources && active ? getOrderShortages(order, data) : [];
  const balance = getBalance(order, data.movements);
  const alertDeadline = getAlertDeadline(order);
  const refundDue = Boolean(alertDeadline && now.getTime() >= alertDeadline.getTime());
  const closeBlockers = active ? getCloseBlockers(order, data, now) : [];
  const schedule = getBlockSchedule(order.shift, order.blocks, order.activity);
  const rule = ACTIVITY_RULES[order.activity];
  const itemFor = (memberId: string | null, category: string) => {
    const reservation = reservations.find((item) => item.memberId === memberId && data.inventory.find((unit) => unit.id === item.itemId)?.category === category);
    return data.inventory.find((unit) => unit.id === reservation?.itemId);
  };
  const provisional = reservations.filter((item) => item.memberId === null).length;
  const ownCrewIds = data.crew.filter((member) => member.profileId === profile.id).map((member) => member.id);
  const canPropose = active && (profile.role === "responsable" || profile.role === "equipo");

  return (
    <div className="animate-rise-in">
      <Link to="/ordenes" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Volver a órdenes</Link>
      <PageHeader eyebrow={`${order.code} · ${order.shift}`} title={orderTitle(order, group)} description={`${orderActivity(order)} · ${formatDate(order.date)} · ${order.startTime} a ${order.endTime} hs`} actions={<><Button variant="outline" size="icon" aria-label="Descargar calendario" onClick={() => downloadOrderCalendar(order, group)} className="rounded-xl"><Download className="size-4" /></Button>{coordination || profile.role === "responsable" ? <Button variant="outline" size="icon" aria-label="Compartir por WhatsApp" onClick={() => shareOrderByWhatsApp(order, group, sea)} className="rounded-xl"><Share2 className="size-4" /></Button> : null}<StatusBadge status={status} /></>} />

      {order.status === "en_alerta" ? (
        <div className="mb-5 rounded-2xl border border-accent/40 bg-accent/15 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="size-4" /> {profile.role === "responsable" ? "Hoy el mar no acompaña: elegí otra fecha" : "En alerta por el estado del mar"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{profile.role === "responsable" ? `Tu seña queda guardada. ${order.rescheduleCount === 0 ? "Proponé otro turno y lo reprogramamos sin costo." : "Esta orden ya usó su reprogramación sin costo."}` : `La seña se conserva. ${order.rescheduleCount === 0 ? "Se puede reprogramar una vez sin costo a un turno con equipo y cuadrilla disponibles." : "Ya usó su reprogramación sin costo."}`}{alertDeadline ? ` Sin acuerdo antes del ${formatDateTime(alertDeadline)} se devuelve el 100 % de lo pagado.` : ""}</p>
          {coordination ? <div className="mt-3 flex flex-wrap gap-2">{order.rescheduleCount === 0 ? <RescheduleDialog order={order} /> : null}{refundDue ? <Button size="sm" variant="outline" className="rounded-xl" onClick={() => void act(() => refundAlertOrder(id), "Devolución del 100 % registrada")}>Devolver {currency.format(getPaid(order.id, data.movements))}</Button> : null}</div> : canPropose && profile.role === "responsable" ? <div className="mt-3"><ChangeDialog order={order} /></div> : null}
        </div>
      ) : null}
      {order.status === "confirmada_faltantes" && canSeeResources ? (
        <div className="mb-5 rounded-2xl border border-accent/40 bg-accent/15 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="size-4" /> Confirmada con faltantes</p>
          <ul className="mt-2 space-y-1 text-xs">{shortages.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="mt-2 text-xs text-muted-foreground">Hay que resolverlo antes del {formatDateTime(getShortageDeadline(order))}: cambiá el talle de quien no tiene traje, o mové la orden a un turno con cupo.</p>
          {coordination ? <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" className="rounded-xl" onClick={() => void act(async () => { const left = await refreshOrder(id); if (left.length) throw new Error(`${left.join(", ")} en ese turno. ${left.some((item) => item.includes("traje talle M")) ? "Probá con L o con la tarde." : "Probá con otro talle o con la tarde."}`); }, "Reserva completa: la orden quedó confirmada")}><RefreshCw className="size-4" /> Volver a reservar</Button><RescheduleDialog order={order} /></div> : null}
        </div>
      ) : null}
      {status === "realizada" && coordination ? <div className="mb-5 rounded-2xl border bg-card p-4 shadow-soft"><p className="text-sm font-semibold">Jornada realizada: falta el cierre</p><p className="mt-1 text-xs text-muted-foreground">{closeBlockers.length ? closeBlockers.join(" · ") : "Todo listo para cerrar desde la pestaña Cierre."}</p></div> : null}

      <Tabs defaultValue="resumen" className="gap-5">
        <TabsList className="grid h-auto w-full grid-cols-4 rounded-xl bg-muted p-1"><TabsTrigger value="resumen" className="rounded-lg text-[11px] sm:text-xs">Resumen</TabsTrigger><TabsTrigger value="recursos" className="rounded-lg text-[11px] sm:text-xs">Recursos</TabsTrigger><TabsTrigger value="integrantes" className="rounded-lg text-[11px] sm:text-xs">Integrantes</TabsTrigger><TabsTrigger value="cierre" className="rounded-lg text-[11px] sm:text-xs">Cierre</TabsTrigger></TabsList>

        <TabsContent value="resumen">
          <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
            <div className="space-y-5">
              <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Ficha de la jornada</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-5 pb-5 sm:grid-cols-3">
                <div><CalendarDays className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Fecha y turno</p><p className="mt-1 text-sm font-semibold capitalize">{formatDate(order.date)}</p><p className="text-xs text-muted-foreground">{order.shift}{order.originalDate ? ` · antes ${formatDate(order.originalDate)}` : ""}</p></div>
                <div><Users className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Integrantes</p><p className="mt-1 text-sm font-semibold">{order.participants}</p><p className="text-xs text-muted-foreground">{group?.ageRange ?? "Clase personalizada"}</p></div>
                <div><Waves className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase text-muted-foreground">Bloques de {rule.blockMinutes} min</p><p className="mt-1 text-sm font-semibold">{schedule.map((block) => block.start).join(" · ")}</p><p className="text-xs text-muted-foreground">10 min de cambio entre bloques</p></div>
                <div className="col-span-2 sm:col-span-3"><p className="text-[10px] uppercase text-muted-foreground">Punto de encuentro</p><p className="mt-1 text-sm font-semibold">{order.meetingPoint}</p>{order.snack || order.extraLifeguards ? <p className="mt-1 text-xs text-muted-foreground">{[order.snack ? "Con refrigerio" : "", order.extraLifeguards ? `${order.extraLifeguards} guardavidas extra` : ""].filter(Boolean).join(" · ")}</p> : null}</div>
              </CardContent></Card>
              {canSeeResources && active && !shortages.length ? <Card className="border-success/30 bg-success-soft py-0"><CardContent className="flex gap-3 p-4"><CheckCircle2 className="size-5 text-success" /><div><p className="text-sm font-semibold text-success">Equipo y cuadrilla completos</p><p className="mt-1 text-xs text-success/80">Reservados para este turno: nadie más puede tomarlos.</p></div></CardContent></Card> : null}
            </div>
            <div className="space-y-5">
              <Card className="overflow-hidden border-sidebar bg-sidebar py-0 text-sidebar-foreground"><CardContent className="p-5"><div className="flex items-center justify-between"><Waves className="size-5 text-sidebar-primary" /><StatusBadge status={sea} /></div><p className="mt-5 text-xs leading-relaxed text-sidebar-foreground/70">{seaReport?.notes ?? "Coordinación todavía no evaluó el mar de este turno."}</p>{coordination && active ? <div className="mt-5"><SeaShiftDialog date={order.date} shift={order.shift} label="Marcar el mar del turno" /></div> : null}</CardContent></Card>
              {coordination || profile.role === "responsable" ? <Card className="py-0 shadow-soft"><CardContent className="p-5"><p className="text-xs text-muted-foreground">Precio congelado con la seña</p><p className="mt-1 font-display text-4xl font-semibold">{currency.format(order.total)}</p>
                <div className="mt-4 space-y-2 border-t pt-3 text-xs"><div className="flex justify-between"><span className="text-muted-foreground">Seña del 40 %</span><span>{currency.format(order.depositAmount)}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Cobrado</span><span className="font-semibold text-success">{currency.format(getPaid(order.id, data.movements))}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Saldo</span><span className="font-semibold">{currency.format(balance)}</span></div></div>
                {coordination ? <div className="mt-4 flex flex-wrap gap-2">{balance > 0 ? <MovementDialog order={order} /> : null}{active && order.kind === "grupo" ? <CancelDialog order={order} /> : null}</div> : null}
                <TestPaymentDialog target={{ orderId: order.id }} />
              </CardContent></Card> : null}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="recursos">
          {canSeeResources ? <div className="grid gap-5 lg:grid-cols-2">
            <Card className="border-t-4 border-t-primary bg-info-soft/35 py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="flex items-center gap-3 font-display text-2xl uppercase"><span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><PackageCheck className="size-5" /></span> Equipo por integrante</CardTitle><p className="text-xs font-semibold text-primary">{reservations.length} unidades reservadas{provisional ? ` · ${provisional} para integrantes que todavía no cargaron peso y talle` : ""}</p></CardHeader><CardContent className="pb-5">
              <div className="max-h-96 divide-y overflow-y-auto">{members.map((member) => {
                const board = rule.board ? itemFor(member.id, rule.board) : undefined;
                const suit = itemFor(member.id, "Traje");
                const buoy = rule.buoy ? itemFor(member.id, "Boya") : undefined;
                return <div key={member.id} className="py-2.5 text-xs"><p className="font-semibold">{member.fullName} <span className="font-normal text-muted-foreground">· {member.weightKg} kg · talle {member.wetsuitSize}</span></p><p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                  {rule.board ? <span className={board ? "" : "font-semibold text-foreground"}>{board ? `${board.assetCode} · ${board.size}` : `Falta tabla de ${boardSizeForWeight(order.activity, member.weightKg)}`}</span> : null}
                  <span className={suit ? "" : "font-semibold text-foreground"}>{suit ? `${suit.assetCode} · ${suit.name.toLowerCase()} ${suit.size}` : `Falta traje talle ${member.wetsuitSize}`}</span>
                  {rule.buoy ? <span className={buoy ? "" : "font-semibold text-foreground"}>{buoy ? buoy.assetCode : "Falta boya"}</span> : null}
                </p></div>;
              })}{!members.length ? <p className="py-6 text-center text-sm text-muted-foreground">Sin lista cargada: el equipo está reservado por cantidad, con la medida más abundante.</p> : null}</div>
              {profile.role === "equipo" && active ? <div className="mt-3"><DamageDialog orderId={order.id} label="Informar daño de esta orden" /></div> : null}
            </CardContent></Card>
            <Card className="border-t-4 border-t-accent bg-warning-soft/45 py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="flex items-center gap-3 font-display text-2xl uppercase"><span className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground"><ShieldCheck className="size-5" /></span> Cuadrilla</CardTitle><p className="text-xs font-semibold text-foreground">Necesita {requirements.instructors} {requirements.instructors === 1 ? "profe" : "profes"} y {requirements.lifeguards} guardavidas</p></CardHeader><CardContent className="space-y-2 pb-5">
              {coordination ? assignments.map((assignment) => { const member = data.crew.find((item) => item.id === assignment.crewMemberId); return <div key={assignment.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3"><div className="flex size-9 items-center justify-center rounded-full bg-secondary font-display text-lg font-semibold">{member?.fullName.slice(-1)}</div><div className="min-w-0"><p className="truncate text-sm font-semibold">{member?.fullName}</p><p className="truncate text-[11px] text-muted-foreground">{assignment.role === "guardavida" ? "Guardavidas" : "Profe"} · {member?.specialties.join(", ")}</p></div><p className="text-xs font-semibold">{currency.format(assignment.hourlyRate)}/h</p></div>; }) : <p className="text-sm text-muted-foreground">La cuadrilla la arma y la ve coordinación.</p>}
              {coordination && !assignments.length ? <p className="py-6 text-center text-sm text-muted-foreground">Sin cuadrilla asignada.</p> : null}
            </CardContent></Card>
          </div> : <EmptyState title="Recursos a cargo de coordinación" description="Tu rol ve el estado de la jornada, pero no el detalle del inventario ni de la cuadrilla." />}
        </TabsContent>

        <TabsContent value="integrantes">
          <Card className="py-0 shadow-soft"><CardHeader className="flex-row items-center justify-between gap-3 pt-5"><div><CardTitle className="font-display text-2xl uppercase">Lista</CardTitle><p className="mt-1 text-xs text-muted-foreground">{members.length} de {order.participants} · {members.filter((item) => item.present).length} presentes</p></div>{active && order.kind === "grupo" && ["coordinacion", "responsable"].includes(profile.role) && members.length < order.participants ? <MemberDialog target={{ orderId: order.id }} activity={order.activity} next={members.length + 1} /> : null}</CardHeader><CardContent className="pb-5">
            {members.length ? <div className="divide-y">{members.map((member) => (
              <div key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3">
                <div className="min-w-0"><p className="truncate text-sm font-semibold">{member.fullName}</p><p className="text-[11px] text-muted-foreground">{member.age} años · {member.weightKg} kg · {member.experience}</p>{member.medicalNotes ? <p className="mt-1 text-[11px] font-medium">{member.medicalNotes}</p> : null}</div>
                {coordination && active ? (
                  <select aria-label={`Talle de ${member.fullName}`} value={member.wetsuitSize} onChange={(event) => void act(() => updateMemberSize(member.id, event.target.value), `Talle cambiado a ${event.target.value}`)} className="h-9 rounded-md border bg-background px-2 text-xs">{WETSUIT_SIZES.map((size) => <option key={size} value={size}>Traje {size}</option>)}</select>
                ) : <span className="rounded-full bg-secondary px-3 py-1 text-xs text-secondary-foreground">Traje {member.wetsuitSize}</span>}
                <div className="col-span-2 flex flex-wrap items-center gap-2">
                  {active && (coordination || profile.role === "profe") ? <>
                    <Button size="sm" variant={member.present === true ? "default" : "outline"} className="h-8 rounded-lg" aria-pressed={member.present === true} onClick={() => void act(() => setAttendance(member.id, true), `${member.fullName}: presente`)}><Check className="size-3" /> Presente</Button>
                    <Button size="sm" variant={member.present === false ? "default" : "outline"} className="h-8 rounded-lg" aria-pressed={member.present === false} onClick={() => void act(() => setAttendance(member.id, false), `${member.fullName}: ausente`)}><X className="size-3" /> Ausente</Button>
                  </> : member.present !== null ? <span className="text-[11px] text-muted-foreground">{member.present ? "Presente" : "Ausente"}</span> : null}
                  {canPropose ? <ChangeDialog order={order} member={member} /> : null}
                </div>
              </div>
            ))}</div> : <EmptyState title="Lista todavía vacía" description="Cada integrante se carga con edad, peso y talle para reservarle su equipo." />}
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="cierre">
          <div className="space-y-5">
            <SafetyChecklist order={order} data={data} />
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Cierre de jornada</CardTitle><p className="text-xs text-muted-foreground">Cada profe carga presentes y horas reales; el encargado controla la devolución.</p></CardHeader><CardContent className="space-y-4 pb-5">
              <div><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Horas reales</p><div className="space-y-2">{assignments.map((assignment) => <HoursRow key={assignment.id} assignment={assignment} name={data.crew.find((item) => item.id === assignment.crewMemberId)?.fullName ?? "Cuadrilla"} editable={active && (coordination || ownCrewIds.includes(assignment.crewMemberId))} />)}{!assignments.length ? <p className="text-sm text-muted-foreground">{profile.role === "profe" || coordination ? "Sin cuadrilla asignada." : "Las horas las carga cada profe."}</p> : null}</div></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3"><div><p className="text-sm font-semibold">Devolución del equipo</p><p className="text-[11px] text-muted-foreground">{order.returnChecked ? "Controlada." : "Pendiente de control. Un daño se informa antes de dar el visto bueno."}</p></div>{order.returnChecked ? <Check className="size-4 text-success" /> : active && canSeeResources ? <div className="flex flex-wrap justify-end gap-2"><DamageDialog orderId={order.id} label="Daño" /><Button size="sm" className="rounded-lg" onClick={() => void act(() => confirmReturn(id), "Devolución controlada")}>Devolución controlada</Button></div> : null}</div>
              {coordination && active ? <div className="rounded-xl bg-muted p-4"><p className="text-sm font-semibold">{closeBlockers.length ? "Todavía no se puede cerrar" : "Lista para cerrar"}</p>{closeBlockers.length ? <ul className="mt-2 space-y-1 text-xs text-muted-foreground">{closeBlockers.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-1 text-xs text-muted-foreground">Al cerrar se imputa a {order.activity} el costo de cuadrilla por horas reales y el desgaste del equipo usado.</p>}<Button className="mt-3 w-full rounded-xl" disabled={closeBlockers.length > 0} onClick={() => void act(() => closeOrder(id), "Jornada cerrada y facturación interna imputada")}>Cerrar jornada</Button></div> : null}
              {order.status === "cerrada" && order.closedAt ? <p className="rounded-xl bg-success-soft p-3 text-xs text-success">Cerrada el {formatDateTime(order.closedAt)}.</p> : null}
            </CardContent></Card>
            {coordination ? <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Movimientos</CardTitle></CardHeader><CardContent className="pb-5"><div className="divide-y">{movements.map((movement) => <div key={movement.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{movement.concept}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{movementTypeLabels[movement.type]} · {movement.method} · {formatDate(movement.date)}</p></div><p className="text-sm font-semibold">{movement.direction === "salida" ? "−" : movement.direction === "entrada" ? "+" : ""}{currency.format(movement.amount)}</p></div>)}{!movements.length ? <p className="py-8 text-center text-sm text-muted-foreground">Sin movimientos.</p> : null}</div><p className="mt-3 rounded-xl bg-muted p-3 text-[11px] text-muted-foreground">Los movimientos no se borran. Las correcciones se cargan como ajustes.</p></CardContent></Card> : null}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
