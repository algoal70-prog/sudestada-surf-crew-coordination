import type { ReactNode } from "react";
import { ArrowUpRight, Inbox, LoaderCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  orderStatusLabels,
  proposalStatusLabels,
  seaStatusLabels,
} from "@/lib/format";
import type { OrderDisplayStatus, ProposalStatus, SeaStatus } from "@/types";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="font-display text-4xl font-semibold uppercase leading-none tracking-[-0.02em] text-foreground sm:text-5xl">
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function StatusBadge({ status, kind }: { status: ProposalStatus | OrderDisplayStatus | SeaStatus; kind?: "proposal" }) {
  const label =
    kind === "proposal" && status in proposalStatusLabels
      ? proposalStatusLabels[status as ProposalStatus]
      : status in orderStatusLabels
        ? orderStatusLabels[status as OrderDisplayStatus]
        : status in proposalStatusLabels
          ? proposalStatusLabels[status as ProposalStatus]
          : seaStatusLabels[status as SeaStatus];
  const tone = ["confirmada", "cerrada", "apto", "reprogramada", "realizada"].includes(status)
    ? "border-success/20 bg-success-soft text-success"
    : ["solicitud", "presupuestada", "aprobada_sin_sena", "pendiente", "restringido", "en_curso"].includes(status)
      ? "border-warning/20 bg-warning-soft text-warning"
      : ["en_alerta", "no_apto", "confirmada_faltantes", "cambios_pedidos"].includes(status)
        ? "border-accent/40 bg-accent/20 text-foreground"
        : "border-border bg-muted text-muted-foreground";
  return <Badge variant="outline" className={cn("rounded-full px-2.5 font-semibold", tone)}>{label}</Badge>;
}

export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: "default" | "success" | "warning";
}) {
  return (
    <Card className="gap-0 overflow-hidden border-border bg-card py-0 shadow-soft">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-foreground/70">{label}</p>
            <p className="mt-2 font-display text-3xl font-semibold leading-none tracking-tight sm:text-4xl">{value}</p>
          </div>
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl",
              tone === "success" && "bg-success-soft text-success",
              tone === "warning" && "bg-warning-soft text-warning",
              tone === "default" && "bg-secondary text-secondary-foreground",
            )}
          >
            {icon}
          </div>
        </div>
        <p className="mt-3 flex items-center gap-1 text-[11px] font-medium text-foreground/65">
          {detail} <ArrowUpRight className="size-3" />
        </p>
      </CardContent>
    </Card>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <Inbox className="size-5" />
      </div>
      <h3 className="font-display text-2xl font-semibold uppercase">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadingScreen({ label = "Preparando la jornada…" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-muted-foreground">
      <LoaderCircle className="size-5 animate-spin text-primary" /> {label}
    </div>
  );
}
