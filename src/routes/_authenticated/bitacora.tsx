import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, GitPullRequestArrow, History, X } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { Field, FormDialog, act } from "@/components/app/form-dialog";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useVisibleData } from "@/hooks/use-visible-data";
import { formatDate, formatDateTime } from "@/lib/format";
import { pageHead } from "@/lib/head";
import type { ChangeProposal } from "@/types";

export const Route = createFileRoute("/_authenticated/bitacora")({
  component: LogPage,
  head: () => pageHead("Bitácora y cambios", "Comandos aplicados y rechazados con su revisión, y cambios propuestos que revisa otra persona."),
});

const TONES: Record<ChangeProposal["status"], string> = { pendiente: "bg-warning-soft text-warning", aprobada: "bg-success-soft text-success", rechazada: "bg-muted text-muted-foreground" };

function RejectDialog({ change }: { change: ChangeProposal }) {
  const { reviewChange } = useVisibleData();
  const [note, setNote] = useState("");
  return (
    <FormDialog trigger={<Button size="sm" variant="outline" className="rounded-lg"><X className="size-3" /> Rechazar</Button>} title="Rechazar el cambio" description="El registro queda como está y el motivo se guarda con la propuesta." submitLabel="Rechazar cambio" success="Cambio rechazado" onSubmit={() => reviewChange(change.id, false, note, change.revision ?? 1)}>
      <Field label="Motivo del rechazo"><Textarea required value={note} onChange={(event) => setNote(event.target.value)} /></Field>
    </FormDialog>
  );
}

function LogPage() {
  const { data, profile, reviewChange } = useVisibleData();
  if (!["coordinacion", "responsable", "equipo"].includes(profile.role)) return <AccessDenied />;
  const coordination = profile.role === "coordinacion";
  const applied = data.commands.filter((item) => item.status === "aplicado");
  const describe = (change: ChangeProposal) => {
    const member = data.members.find((item) => item.id === change.memberId);
    return change.kind === "cambiar_talle" ? `Pasar a ${member?.fullName ?? "un integrante"} a talle ${change.wetsuitSize}` : `Mover al ${change.date ? formatDate(change.date) : ""} · ${change.shift}`;
  };

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Quién hizo qué" title="Bitácora" description={coordination ? "Cada acción queda como un comando. Los cambios propuestos los revisa una persona distinta de quien los pidió." : "Los cambios que propusiste y su revisión."} />
      {coordination ? (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <StatCard label="Aplicados" value={String(applied.length)} detail={`Última revisión ${Math.max(0, ...applied.map((item) => item.revision ?? 0))}`} icon={<Check className="size-4" />} tone="success" />
          <StatCard label="Rechazados" value={String(data.commands.length - applied.length)} detail="Sin evento ni cambios" icon={<X className="size-4" />} />
          <StatCard label="Por revisar" value={String(data.changeProposals.filter((item) => item.status === "pendiente").length)} detail="Cambios propuestos" icon={<GitPullRequestArrow className="size-4" />} tone="warning" />
        </div>
      ) : null}

      <section className="mb-8">
        <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Cambios propuestos</h2>
        {data.changeProposals.length ? <div className="grid gap-3 md:grid-cols-2">{data.changeProposals.map((change) => { const order = data.orders.find((item) => item.id === change.orderId); return (
          <Card key={change.id} className="py-0 shadow-soft"><CardContent className="p-4">
            <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold">{describe(change)}</p><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${TONES[change.status]}`}>{change.status}</span></div>
            <p className="mt-1 text-xs text-muted-foreground">{change.reason}</p>
            <p className="mt-3 text-[11px] text-muted-foreground">Propuso {change.createdByName} · {formatDateTime(change.createdAt)}{order ? <> · <Link to="/ordenes/$id" params={{ id: order.id }} className="font-semibold text-primary">{order.code}</Link></> : null}</p>
            {change.reviewedByName ? <p className="mt-1 text-[11px] text-muted-foreground">Revisó {change.reviewedByName}{change.reviewNote ? `: ${change.reviewNote}` : ""}</p> : null}
            {coordination && change.status === "pendiente" ? (change.createdBy === profile.id ? <p className="mt-3 text-[11px] text-muted-foreground">Lo propusiste vos: lo tiene que revisar otra persona.</p> : <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" className="rounded-lg" onClick={() => void act(() => reviewChange(change.id, true, "", change.revision ?? 1), "Cambio aprobado y aplicado")}><Check className="size-3" /> Aprobar y aplicar</Button><RejectDialog change={change} /></div>) : null}
          </CardContent></Card>
        ); })}</div> : <EmptyState title="Sin cambios propuestos" description="Desde una orden se puede proponer otro talle u otro turno; coordinación lo revisa acá." />}
      </section>

      {coordination ? (
        <section>
          <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-semibold uppercase"><History className="size-5 text-primary" /> Comandos</h2>
          <Card className="overflow-hidden py-0 shadow-soft"><div className="divide-y">{data.commands.map((command) => (
            <div key={command.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 px-4 py-3">
              <span className={command.status === "aplicado" ? "mt-0.5 rounded-full bg-success-soft px-2 py-1 text-[10px] font-bold text-success" : "mt-0.5 rounded-full bg-muted px-2 py-1 text-[10px] font-bold text-muted-foreground"}>{command.revision !== null ? `Rev. ${command.revision}` : "Rechazado"}</span>
              <div className="min-w-0"><p className="truncate text-xs font-semibold">{command.label}</p><p className="mt-0.5 truncate text-[10px] text-muted-foreground">{command.actorName} · {formatDateTime(command.createdAt)} · {command.event ?? command.reason}</p><p className="truncate text-[10px] text-muted-foreground/70">{command.id}</p></div>
            </div>
          ))}</div></Card>
        </section>
      ) : null}
    </div>
  );
}
