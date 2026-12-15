import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, FileCheck2, FileText, Search, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AccessDenied } from "@/components/app/access-denied";
import { NewProposalDialog } from "@/components/app/new-proposal-dialog";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { useVisibleData } from "@/hooks/use-visible-data";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/propuestas")({
  component: ProposalsPage,
  head: () => pageHead("Propuestas y presupuestos", "Recibí consultas, cotizá actividades y convertí propuestas aceptadas en órdenes de jornada."),
});

function ProposalsPage() {
  const { data, profile } = useVisibleData();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("todas");
  const proposals = useMemo(() => data.proposals.filter((proposal) => {
    const group = data.groups.find((item) => item.id === proposal.groupId);
    const matchesSearch = `${proposal.code} ${group?.name} ${proposal.activity}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (filter === "todas" || proposal.status === filter);
  }), [data, search, filter]);

  if (!["coordinacion", "responsable"].includes(profile.role)) return <AccessDenied />;
  const quotedValue = data.proposals.filter((item) => item.status === "cotizada").reduce((sum, item) => sum + item.total, 0);

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Del primer mensaje a la jornada" title="Propuestas" description="Consultas, presupuestos y aceptaciones en un solo pipeline." actions={profile.role === "coordinacion" ? <NewProposalDialog /> : undefined} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Consultas abiertas" value={String(data.proposals.filter((item) => ["consulta", "cotizada"].includes(item.status)).length)} detail="Esperan respuesta" icon={<FileText className="size-4" />} />
        <StatCard label="Aceptadas" value={String(data.proposals.filter((item) => item.status === "aceptada").length)} detail="Listas para orden" icon={<FileCheck2 className="size-4" />} tone="success" />
        <StatCard label="En negociación" value={currency.format(quotedValue)} detail="Presupuestos cotizados" icon={<CalendarDays className="size-4" />} tone="warning" />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar grupo, propuesta o actividad…" className="h-10 bg-card pl-9" /></div>
        <select value={filter} onChange={(event) => setFilter(event.target.value)} className="h-10 rounded-md border border-input bg-card px-3 text-sm"><option value="todas">Todos los estados</option><option value="consulta">Consultas</option><option value="cotizada">Cotizadas</option><option value="aceptada">Aceptadas</option><option value="convertida">Convertidas</option></select>
      </div>
      {proposals.length === 0 ? <EmptyState title="No hay propuestas" description="Todavía no hay consultas que coincidan con esta búsqueda." /> : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
          <div className="hidden grid-cols-[1.25fr_1fr_0.75fr_0.7fr_0.6fr_24px] gap-4 border-b bg-muted/60 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:grid"><span>Grupo / propuesta</span><span>Actividad</span><span>Fecha</span><span>Presupuesto</span><span>Estado</span><span /></div>
          <div className="divide-y">{proposals.map((proposal) => {
            const group = data.groups.find((item) => item.id === proposal.groupId);
            return (
              <Link key={proposal.id} to="/propuestas/$id" params={{ id: proposal.id }} className="group block px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5 md:grid md:grid-cols-[1.25fr_1fr_0.75fr_0.7fr_0.6fr_24px] md:items-center md:gap-4">
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold">{group?.name}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{proposal.code} · {group?.kind}</p></div><div className="md:hidden"><StatusBadge status={proposal.status} /></div></div>
                <div className="mt-3 md:mt-0"><p className="text-xs font-medium">{proposal.activity}</p><p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground"><Users className="size-3" />{proposal.participants} · {proposal.blocks} bloque{proposal.blocks > 1 ? "s" : ""}</p></div>
                <div className="mt-3 flex items-center justify-between md:mt-0 md:block"><p className="text-xs">{formatDate(proposal.requestedDate)}</p><p className="text-[11px] text-muted-foreground md:mt-1">{proposal.shift}</p></div>
                <p className="mt-3 font-display text-xl font-semibold md:mt-0 md:text-lg">{currency.format(proposal.total)}</p>
                <div className="hidden md:block"><StatusBadge status={proposal.status} /></div>
                <ArrowRight className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary md:block" />
              </Link>
            );
          })}</div>
        </div>
      )}
    </div>
  );
}
