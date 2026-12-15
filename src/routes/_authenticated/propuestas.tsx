import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileCheck2, FileText, HandCoins, Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AccessDenied } from "@/components/app/access-denied";
import { NewProposalDialog } from "@/components/app/new-proposal-dialog";
import { EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/app/primitives";
import { useNow } from "@/hooks/use-now";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getProposalStatus, isLatestVersion } from "@/lib/business";
import { currency, formatDate, proposalStatusLabels } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/propuestas")({
  component: ProposalsPage,
  head: () => pageHead("Solicitudes y presupuestos", "Solicitudes de grupos, presupuestos por integrante y bloque, versiones, aprobación y seña."),
});

function ProposalsPage() {
  const { data, profile } = useVisibleData();
  const now = useNow();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("vigentes");
  const rows = useMemo(
    () =>
      data.proposals
        .map((proposal) => ({ proposal, status: getProposalStatus(proposal, now), group: data.groups.find((item) => item.id === proposal.groupId) }))
        .filter(({ proposal, status, group }) => {
          const matches = `${proposal.code} ${group?.name} ${proposal.activity}`.toLowerCase().includes(search.toLowerCase());
          const byFilter = filter === "todas" ? true : filter === "vigentes" ? isLatestVersion(proposal, data.proposals) && !["confirmada", "vencida"].includes(status) : status === filter;
          return matches && byFilter;
        }),
    [data, search, filter, now],
  );
  if (!["coordinacion", "responsable"].includes(profile.role)) return <AccessDenied />;
  const latest = data.proposals.filter((item) => isLatestVersion(item, data.proposals)).map((item) => ({ item, status: getProposalStatus(item, now) }));
  const waiting = latest.filter(({ status }) => status === "aprobada_sin_sena");

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Del primer mensaje a la seña" title="Solicitudes" description="Cada pedido se presupuesta, se aprueba en su última versión y se confirma con la seña." actions={profile.role === "coordinacion" ? <NewProposalDialog /> : undefined} />
      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Por responder" value={String(latest.filter(({ status }) => ["solicitud", "cambios_pedidos"].includes(status)).length)} detail="Solicitudes y cambios" icon={<FileText className="size-4" />} />
        <StatCard label="Presupuestadas" value={String(latest.filter(({ status }) => status === "presupuestada").length)} detail="Vencen a los 7 días" icon={<FileCheck2 className="size-4" />} tone="warning" />
        <StatCard label="Esperan seña" value={currency.format(waiting.reduce((sum, { item }) => sum + item.depositAmount, 0))} detail={`${waiting.length} aprobadas sin seña`} icon={<HandCoins className="size-4" />} tone="success" />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar solicitud" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar grupo, código o disciplina…" className="h-10 bg-card pl-9" /></div>
        <select aria-label="Filtrar por estado" value={filter} onChange={(event) => setFilter(event.target.value)} className="h-10 rounded-md border border-input bg-card px-3 text-sm">
          <option value="vigentes">En curso</option>
          <option value="todas">Todas</option>
          {Object.entries(proposalStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {rows.length === 0 ? <EmptyState title="Nada por acá" description="No hay solicitudes que coincidan con este filtro." /> : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-soft">
          {rows.map(({ proposal, status, group }) => (
            <Link key={proposal.id} to="/propuestas/$id" params={{ id: proposal.id }} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-4 transition-colors hover:bg-muted/50 sm:px-5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{group?.name}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{proposal.code} · v{proposal.version} · {group?.kind}</p>
              </div>
              <StatusBadge status={status} kind="proposal" />
              <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground"><span className="font-medium text-foreground">{proposal.activity}</span><span className="flex items-center gap-1"><Users className="size-3" />{proposal.participants} · {proposal.blocks} {proposal.blocks === 1 ? "bloque" : "bloques"}</span><span>{formatDate(proposal.requestedDate)} · {proposal.shift}</span></p>
              <p className="flex items-center gap-2 font-display text-lg font-semibold">{currency.format(proposal.total)}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" /></p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
