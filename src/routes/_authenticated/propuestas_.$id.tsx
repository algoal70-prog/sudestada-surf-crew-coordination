import { TestPaymentDialog } from "@/components/app/test-payment-dialog";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, MessageSquareWarning, Send, ShieldCheck, Users, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { DepositDialog, MemberDialog } from "@/components/app/dialogs";
import { Field, FormDialog, act } from "@/components/app/form-dialog";
import { NewProposalDialog } from "@/components/app/new-proposal-dialog";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/primitives";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { ACTIVITY_RULES, boardSizeForWeight, getBlockSchedule, getCrewRequirements, getDepositBlocker, getDepositDeadline, getProposalStatus, isDepositWindowOpen, isLatestVersion } from "@/lib/business";
import { currency, formatDate, formatDateTime } from "@/lib/format";
import { pageHead } from "@/lib/head";
import type { Proposal } from "@/types";

export const Route = createFileRoute("/_authenticated/propuestas_/$id")({
  component: ProposalDetailPage,
  head: () => pageHead("Detalle de la solicitud", "Presupuesto por integrante y bloque, versiones, aprobación, seña y lista de integrantes."),
});

function ChangesDialog({ proposal }: { proposal: Proposal }) {
  const { requestChanges } = useVisibleData();
  const [note, setNote] = useState("");
  return (
    <FormDialog
      trigger={<Button variant="outline" className="w-full rounded-xl"><MessageSquareWarning className="size-4" /> Pedir cambios</Button>}
      title="Pedir cambios"
      description="El presupuesto deja de estar aprobable hasta que coordinación emita una nueva versión."
      submitLabel="Registrar el pedido de cambios"
      success="Cambios pedidos: falta la nueva versión"
      onSubmit={() => requestChanges(proposal.id, note)}
    >
      <Field label="Qué cambio pide el grupo"><Textarea required value={note} onChange={(event) => setNote(event.target.value)} /></Field>
    </FormDialog>
  );
}

function ProposalDetailPage() {
  const { id } = Route.useParams();
  const { data, profile, approveProposal, sendBudget } = useVisibleData();
  const now = useNow();
  const proposal = data.proposals.find((item) => item.id === id);
  if (!proposal) return <EmptyState title="Solicitud no disponible" description="No existe o tu rol no tiene acceso." action={<Button asChild><Link to="/propuestas">Volver</Link></Button>} />;
  const group = data.groups.find((item) => item.id === proposal.groupId);
  const order = data.orders.find((item) => item.proposalId === proposal.id);
  const status = getProposalStatus(proposal, now);
  const latest = isLatestVersion(proposal, data.proposals);
  const versions = data.proposals.filter((item) => item.rootId === proposal.rootId).sort((a, b) => b.version - a.version);
  const members = data.members.filter((item) => item.requestId === proposal.rootId);
  const crew = getCrewRequirements(proposal.participants, proposal.activity, { extraLifeguards: proposal.extraLifeguards });
  const schedule = getBlockSchedule(proposal.shift, proposal.blocks, proposal.activity);
  const steps = ["Solicitud", "Presupuestada", "Aprobada sin seña", "Confirmada"];
  const currentStep = { solicitud: 0, presupuestada: 1, cambios_pedidos: 1, aprobada_sin_sena: 2, confirmada: 3, reemplazada: 1, vencida: 1 }[status];
  const coordination = profile.role === "coordinacion";
  const depositBlocker = getDepositBlocker(proposal, data.proposals, now);
  const deadline = getDepositDeadline(proposal);
  const frozen = versions.some((item) => item.status === "confirmada");
  const rule = ACTIVITY_RULES[proposal.activity];

  return (
    <div className="animate-rise-in">
      <Link to="/propuestas" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Volver a solicitudes</Link>
      <PageHeader eyebrow={`${proposal.code} · versión ${proposal.version}`} title={group?.name ?? "Solicitud"} description={`${proposal.activity} para ${proposal.participants} integrantes · ${group?.kind ?? ""}`} actions={<StatusBadge status={status} kind="proposal" />} />
      {!latest ? <p className="mb-5 rounded-2xl bg-muted p-4 text-sm">Esta es una versión anterior. Solo se aprueba la última. <Link to="/propuestas/$id" params={{ id: versions[0]?.id ?? proposal.id }} className="font-semibold text-primary">Ver la versión {versions[0]?.version}</Link></p> : null}
      {status === "cambios_pedidos" ? <p className="mb-5 rounded-2xl bg-accent/20 p-4 text-sm"><span className="font-semibold">Cambios pedidos:</span> {proposal.changeNote}</p> : null}
      <div className="mb-6 grid grid-cols-4 gap-1 rounded-2xl border bg-card p-3 shadow-soft sm:gap-3 sm:p-4">
        {steps.map((step, index) => <div key={step} className="flex flex-col items-center gap-2 text-center"><div className={index <= currentStep ? "flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" : "flex size-7 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground"}>{index < currentStep ? <Check className="size-4" /> : index + 1}</div><span className={index <= currentStep ? "text-[10px] font-semibold leading-tight text-primary sm:text-xs" : "text-[10px] leading-tight text-muted-foreground sm:text-xs"}>{step}</span></div>)}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="min-w-0 space-y-5">
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Detalle del pedido</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-5 pb-5 sm:grid-cols-4">
            <div><CalendarDays className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Fecha</p><p className="mt-1 text-sm font-semibold">{formatDate(proposal.requestedDate)}</p></div>
            <div><Clock3 className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Turno</p><p className="mt-1 text-sm font-semibold">{proposal.shift}</p><p className="text-[11px] text-muted-foreground">{schedule.map((block) => `${block.start}–${block.end}`).join(" · ")}</p></div>
            <div><Users className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Grupo</p><p className="mt-1 text-sm font-semibold">{proposal.participants} integrantes</p><p className="text-[11px] text-muted-foreground">{proposal.minAge} a {proposal.maxAge} años</p></div>
            <div><Waves className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Bloques</p><p className="mt-1 text-sm font-semibold">{proposal.blocks} de {rule.blockMinutes} min</p></div>
            <div className="col-span-2 sm:col-span-4"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Notas</p><p className="mt-1 text-sm leading-relaxed">{proposal.notes || "Sin notas adicionales."}</p></div>
          </CardContent></Card>
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Qué va a reservar</CardTitle></CardHeader><CardContent className="pb-5">
            <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-secondary p-4"><p className="font-display text-4xl font-semibold text-secondary-foreground">{crew.instructors}</p><p className="text-xs text-secondary-foreground/70">Profes · 1 cada {rule.ratio}</p></div><div className="rounded-xl bg-success-soft p-4"><p className="font-display text-4xl font-semibold text-success">{crew.lifeguards}</p><p className="text-xs text-success/80">Guardavidas{proposal.extraLifeguards ? ` · ${proposal.extraLifeguards} extra` : ""}</p></div></div>
            {proposal.activity === "Aguas abiertas" ? <p className="mt-3 flex gap-2 rounded-xl bg-warning-soft p-3 text-xs leading-relaxed"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Todos los profes deben tener especialidad de natación o guardavidas.</p> : null}
            <p className="mt-3 text-xs text-muted-foreground">{rule.board ? "Una tabla de la medida de su peso y un traje de su talle por integrante." : "Un traje de su talle y una boya por integrante."} Nada se reserva hasta registrar la seña.</p>
          </CardContent></Card>
          <Card className="py-0 shadow-soft"><CardHeader className="flex-row flex-wrap items-center justify-between gap-3 pt-5"><div className="min-w-0"><CardTitle className="font-display text-2xl uppercase">Lista de integrantes</CardTitle><p className="mt-1 text-xs text-muted-foreground">{members.length} de {proposal.participants} con edad, peso y talle</p></div>{latest && !order && status !== "vencida" && members.length < proposal.participants ? <MemberDialog target={{ proposalId: proposal.id }} activity={proposal.activity} next={members.length + 1} /> : null}</CardHeader><CardContent className="pb-5">
            {members.length ? <div className="max-h-72 divide-y overflow-y-auto">{members.map((member) => <div key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-xs"><p className="truncate font-medium">{member.fullName} <span className="font-normal text-muted-foreground">· {member.age} años · {member.weightKg} kg</span></p><p className="text-muted-foreground">{boardSizeForWeight(proposal.activity, member.weightKg) ?? "Boya"} · traje {member.wetsuitSize}</p></div>)}</div> : <p className="text-sm text-muted-foreground">Cargar la lista antes de la seña permite reservar la medida de tabla y el talle exactos de cada integrante.</p>}
            {order ? <Button variant="link" asChild className="mt-2 h-auto p-0"><Link to="/ordenes/$id" params={{ id: order.id }}>La lista sigue en la orden</Link></Button> : null}
          </CardContent></Card>
          {versions.length > 1 ? <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Versiones</CardTitle></CardHeader><CardContent className="divide-y pb-3">{versions.map((version) => <Link key={version.id} to="/propuestas/$id" params={{ id: version.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 text-sm"><span className={version.id === proposal.id ? "font-semibold" : ""}>Versión {version.version} · {version.participants} integrantes · {currency.format(version.total)}</span><StatusBadge status={getProposalStatus(version, now)} kind="proposal" /></Link>)}</CardContent></Card> : null}
        </div>
        <div className="min-w-0">
          <Card className="overflow-hidden py-0 shadow-soft lg:sticky lg:top-24"><div className="bg-primary p-5 text-primary-foreground"><p className="text-[10px] font-bold uppercase tracking-[0.18em] opacity-70">Presupuesto</p><p className="mt-2 font-display text-5xl font-semibold">{currency.format(proposal.total)}</p><p className="mt-1 text-xs opacity-70">{frozen ? "Precio congelado con la seña" : "Se congela al registrar la seña"}</p></div><CardContent className="p-5">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-3"><span className="text-muted-foreground">{proposal.participants} integrantes × {proposal.blocks} {proposal.blocks === 1 ? "bloque" : "bloques"} × {currency.format(proposal.unitPrice)}</span><span className="font-semibold">{currency.format(proposal.participants * proposal.blocks * proposal.unitPrice)}</span></div>
              {proposal.extraLifeguards ? <div className="flex justify-between"><span className="text-muted-foreground">{proposal.extraLifeguards} guardavidas extra</span><span>{currency.format(proposal.lifeguardExtraTotal)}</span></div> : null}
              {proposal.snack ? <div className="flex justify-between"><span className="text-muted-foreground">Refrigerio</span><span>{currency.format(proposal.snackTotal)}</span></div> : null}
              <div className="flex justify-between border-t pt-3"><span className="text-muted-foreground">Seña del 40 %</span><span className="font-semibold">{currency.format(proposal.depositAmount)}</span></div>
              {proposal.validUntil ? <div className="flex justify-between"><span className="text-muted-foreground">Vence</span><span>{formatDateTime(proposal.validUntil)}</span></div> : null}
              {coordination ? <div className="flex justify-between border-t pt-3"><span className="text-muted-foreground">Costo interno estimado</span><span>{currency.format(proposal.internalCost)}</span></div> : null}
            </div>
            {status === "aprobada_sin_sena" && deadline ? <p className="mt-4 rounded-xl bg-warning-soft p-3 text-xs">{isDepositWindowOpen(proposal, now) ? `Aprobada: se espera la seña hasta el ${formatDateTime(deadline)}.` : "Pasaron las 72 horas sin seña: sigue aprobada sin seña y no reserva nada."}</p> : null}
            {latest ? <div className="mt-5 space-y-2">
              {coordination && status === "solicitud" ? <Button onClick={() => void act(() => sendBudget(id), "Presupuesto enviado: vence en 7 días")} className="w-full rounded-xl"><Send className="size-4" /> Enviar presupuesto</Button> : null}
              {status === "presupuestada" ? <Button onClick={() => void act(() => approveProposal(id), "Presupuesto aprobado: falta la seña")} className="w-full rounded-xl"><Check className="size-4" /> Aprobar presupuesto</Button> : null}
              {coordination && status === "aprobada_sin_sena" && !depositBlocker ? <DepositDialog proposal={proposal} /> : null}
              <TestPaymentDialog target={{ proposalId: proposal.id }} />
              {["presupuestada", "aprobada_sin_sena"].includes(status) ? <ChangesDialog proposal={proposal} /> : null}
              {coordination && !frozen && status !== "solicitud" ? <NewProposalDialog base={proposal} /> : null}
              {order ? <Button asChild className="w-full rounded-xl"><Link to="/ordenes/$id" params={{ id: order.id }}>Ver la orden <ArrowRight className="size-4" /></Link></Button> : null}
              {status === "vencida" ? <p className="text-center text-xs text-muted-foreground">Venció a los 7 días. Para retomarla hace falta una nueva versión.</p> : null}
            </div> : null}
            <p className="mt-4 text-center text-[10px] leading-relaxed text-muted-foreground">Los pagos de prueba no cobran dinero. La seña y los cobros reales se registran a mano.</p>
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
