import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, FileCheck2, ShieldCheck, Users, Waves } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader, StatusBadge } from "@/components/app/primitives";
import { useVisibleData } from "@/hooks/use-visible-data";
import { ACTIVITY_RULES, getCrewRequirements } from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/propuestas_/$id")({
  component: ProposalDetailPage,
  head: () => pageHead("Detalle de propuesta", "Presupuesto, reglas del grupo y conversión a una orden de jornada."),
});

function ProposalDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, profile, updateProposalStatus, convertProposal } = useVisibleData();
  const [working, setWorking] = useState(false);
  const proposal = data.proposals.find((item) => item.id === id);
  if (!proposal) return <EmptyState title="Propuesta no disponible" description="No existe o tu rol no tiene acceso a esta propuesta." action={<Button asChild><Link to="/propuestas">Volver</Link></Button>} />;
  const group = data.groups.find((item) => item.id === proposal.groupId);
  const order = data.orders.find((item) => item.proposalId === proposal.id);
  const requirements = getCrewRequirements(proposal.participants, proposal.activity);
  const steps = ["Consulta", "Cotizada", "Aceptada", "Orden"];
  const currentStep = { consulta: 0, cotizada: 1, aceptada: 2, convertida: 3 }[proposal.status];

  async function accept() {
    setWorking(true);
    try { await updateProposalStatus(id, "aceptada"); toast.success("Presupuesto marcado como aceptado"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo actualizar"); }
    finally { setWorking(false); }
  }

  async function convert() {
    setWorking(true);
    try {
      const orderId = await convertProposal(id);
      toast.success("Orden creada. Ahora asigná equipo y cuadrilla.");
      await navigate({ to: "/ordenes/$id", params: { id: orderId } });
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo convertir"); }
    finally { setWorking(false); }
  }

  return (
    <div className="animate-rise-in">
      <Link to="/propuestas" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Volver a propuestas</Link>
      <PageHeader eyebrow={proposal.code} title={group?.name ?? "Propuesta"} description={`${proposal.activity} para ${proposal.participants} participantes.`} actions={<StatusBadge status={proposal.status} />} />
      <div className="mb-6 grid grid-cols-4 gap-1 rounded-2xl border bg-card p-3 shadow-soft sm:gap-3 sm:p-4">
        {steps.map((step, index) => <div key={step} className="relative flex flex-col items-center gap-2 text-center"><div className={index <= currentStep ? "z-10 flex size-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground" : "z-10 flex size-7 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground"}>{index < currentStep ? <Check className="size-4" /> : index + 1}</div><span className={index <= currentStep ? "text-[10px] font-semibold text-primary sm:text-xs" : "text-[10px] text-muted-foreground sm:text-xs"}>{step}</span>{index < 3 ? <div className={index < currentStep ? "absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-3.5 h-0.5 bg-primary" : "absolute left-[calc(50%+18px)] right-[calc(-50%+18px)] top-3.5 h-0.5 bg-muted"} /> : null}</div>)}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="space-y-5">
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Detalle del pedido</CardTitle></CardHeader><CardContent className="grid grid-cols-2 gap-5 pb-5 sm:grid-cols-4">
            <div><CalendarDays className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Fecha</p><p className="mt-1 text-sm font-semibold">{formatDate(proposal.requestedDate)}</p></div>
            <div><Clock3 className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Turno</p><p className="mt-1 text-sm font-semibold">{proposal.shift}</p></div>
            <div><Users className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Grupo</p><p className="mt-1 text-sm font-semibold">{proposal.participants} personas</p><p className="text-[11px] text-muted-foreground">{group?.ageRange}</p></div>
            <div><Waves className="mb-2 size-4 text-primary" /><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Duración</p><p className="mt-1 text-sm font-semibold">{proposal.blocks} bloque{proposal.blocks > 1 ? "s" : ""}</p></div>
            <div className="col-span-2 sm:col-span-4"><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Notas</p><p className="mt-1 text-sm leading-relaxed">{proposal.notes || "Sin notas adicionales."}</p></div>
          </CardContent></Card>
          <Card className="py-0 shadow-soft"><CardHeader className="pt-5"><CardTitle className="font-display text-2xl uppercase">Cuadrilla necesaria</CardTitle></CardHeader><CardContent className="pb-5">
            <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-secondary p-4"><p className="font-display text-4xl font-semibold text-secondary-foreground">{requirements.instructors}</p><p className="text-xs text-secondary-foreground/70">Profes · 1 cada {ACTIVITY_RULES[proposal.activity].ratio}</p></div><div className="rounded-xl bg-success-soft p-4"><p className="font-display text-4xl font-semibold text-success">{requirements.lifeguards}</p><p className="text-xs text-success/80">Guardavidas · 1 cada 20</p></div></div>
            {proposal.activity === "Aguas abiertas" ? <p className="mt-3 flex gap-2 rounded-xl bg-warning-soft p-3 text-xs leading-relaxed text-warning"><ShieldCheck className="mt-0.5 size-4 shrink-0" />Todos los profes deben tener especialidad de natación o guardavidas.</p> : null}
            <p className="mt-3 text-xs text-muted-foreground">Además se reserva una tabla y un traje por participante, sujetos a disponibilidad del turno.</p>
          </CardContent></Card>
        </div>
        <div>
          <Card className="sticky top-24 overflow-hidden py-0 shadow-soft"><div className="bg-primary p-5 text-primary-foreground"><p className="text-[10px] font-bold uppercase tracking-[0.18em] opacity-70">Presupuesto</p><p className="mt-2 font-display text-5xl font-semibold">{currency.format(proposal.total)}</p><p className="mt-1 text-xs opacity-70">Precio final · ARS</p></div><CardContent className="p-5">
            <div className="space-y-3 text-sm"><div className="flex justify-between"><span className="text-muted-foreground">Precio por persona</span><span className="font-semibold">{currency.format(proposal.unitPrice)}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Participantes</span><span>{proposal.participants}</span></div><div className="flex justify-between"><span className="text-muted-foreground">Bloques</span><span>{proposal.blocks}</span></div><div className="flex justify-between border-t pt-3"><span className="text-muted-foreground">Válido hasta</span><span>{formatDate(proposal.validUntil)}</span></div></div>
            {profile.role === "coordinacion" ? <div className="mt-6 space-y-2">
              {proposal.status === "cotizada" ? <Button onClick={accept} disabled={working} className="w-full rounded-xl"><Check className="size-4" /> Marcar como aceptada</Button> : null}
              {proposal.status === "aceptada" ? <Button onClick={convert} disabled={working} className="w-full rounded-xl"><FileCheck2 className="size-4" /> Convertir en orden <ArrowRight className="size-4" /></Button> : null}
              {proposal.status === "consulta" ? <Button onClick={accept} disabled={working} className="w-full rounded-xl">Aceptar presupuesto</Button> : null}
              {proposal.status === "convertida" && order ? <Button asChild className="w-full rounded-xl"><Link to="/ordenes/$id" params={{ id: order.id }}>Ver orden generada <ArrowRight className="size-4" /></Link></Button> : null}
            </div> : null}
            <p className="mt-4 text-center text-[10px] leading-relaxed text-muted-foreground">Sin pagos en línea. Los cobros se registran manualmente en la orden.</p>
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
