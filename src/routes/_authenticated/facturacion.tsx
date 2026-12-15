import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleDollarSign, HandCoins, ReceiptText, Search, WalletCards } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { AdjustmentDialog, MovementDialog } from "@/components/app/dialogs";
import { act } from "@/components/app/form-dialog";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useVisibleData } from "@/hooks/use-visible-data";
import { fortnightLabel, getBalance, getDraftSettlements, isActiveOrder } from "@/lib/business";
import { currency, formatDate, movementTypeLabels, orderTitle } from "@/lib/format";
import { pageHead } from "@/lib/head";
import type { SettlementLine, SettlementStatus } from "@/types";

export const Route = createFileRoute("/_authenticated/facturacion")({
  component: BillingPage,
  head: () => pageHead("Facturación y cobranzas", "Cobros manuales, facturación interna por disciplina y liquidaciones quincenales de la cuadrilla."),
});

const STATUS: Record<SettlementStatus, { label: string; tone: string }> = {
  borrador: { label: "Borrador", tone: "bg-warning-soft text-warning" },
  emitida: { label: "Emitida", tone: "bg-secondary text-secondary-foreground" },
  pagada: { label: "Pagada", tone: "bg-success-soft text-success" },
};

function Lines({ lines }: { lines: SettlementLine[] }) {
  return <div className="mt-3 space-y-1 border-t pt-3 text-[11px] text-muted-foreground">{lines.map((line) => <p key={line.assignmentId} className="flex justify-between gap-3"><span className="truncate">{formatDate(line.date)} · {line.label} · {line.orderCode}</span><span className="shrink-0">{line.hours} h · {currency.format(line.amount)}</span></p>)}{!lines.length ? <p>Sin horas en esta quincena.</p> : null}</div>;
}

function BillingPage() {
  const { data, profile, issueSettlement, paySettlement } = useVisibleData();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("todos");
  const drafts = useMemo(() => getDraftSettlements(data), [data]);
  const movements = data.movements.filter((movement) => {
    const order = data.orders.find((item) => item.id === movement.orderId);
    return `${movement.concept} ${order?.code ?? ""} ${movement.method}`.toLowerCase().includes(search.toLowerCase()) && (type === "todos" || movement.type === type);
  });
  if (!["coordinacion", "profe"].includes(profile.role)) return <AccessDenied />;
  const coordination = profile.role === "coordinacion";
  const sum = (kind: string) => data.movements.filter((item) => item.type === kind).reduce((total, item) => total + item.amount, 0);
  const pending = data.orders.reduce((total, order) => total + getBalance(order, data.movements), 0);
  const toSettle = drafts.reduce((total, draft) => total + draft.total, 0) + data.settlements.filter((item) => item.status === "emitida").reduce((total, item) => total + item.total, 0);
  const name = (crewMemberId: string) => data.crew.find((item) => item.id === crewMemberId)?.fullName ?? "Cuadrilla";
  const withBalance = data.orders.filter((order) => getBalance(order, data.movements) > 0);

  return (
    <div className="animate-rise-in">
      <PageHeader eyebrow="Cada peso deja rastro" title={coordination ? "Facturación" : "Mi liquidación"} description={coordination ? "Cobros a mano, facturación interna por orden cerrada y liquidaciones por quincena. Nada se borra." : "Tus horas de órdenes y clases individuales, por quincena."} />
      {coordination ? (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Cobrado" value={currency.format(sum("cobro") - sum("devolucion"))} detail="Cobros menos devoluciones" icon={<CircleDollarSign className="size-4" />} tone="success" />
          <StatCard label="Por cobrar" value={currency.format(pending)} detail="Saldo de órdenes" icon={<WalletCards className="size-4" />} tone="warning" />
          <StatCard label="Liquidado" value={currency.format(sum("liquidacion"))} detail="Pagado a la cuadrilla" icon={<HandCoins className="size-4" />} />
          <StatCard label="Por liquidar" value={currency.format(toSettle)} detail="Borradores y emitidas" icon={<ReceiptText className="size-4" />} />
        </div>
      ) : null}

      <section className="mb-8">
        <h2 className="font-display text-2xl font-semibold uppercase">Liquidaciones por quincena</h2>
        <p className="mb-3 text-xs text-muted-foreground">Borrador → emitida → pagada. Una emitida no se edita: se corrige con un ajuste en la siguiente.</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {drafts.map((draft) => (
            <Card key={`${draft.crewMemberId}${draft.period}`} className="py-0 shadow-soft"><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{name(draft.crewMemberId)}</p><p className="text-[11px] text-muted-foreground">{fortnightLabel(draft.period)}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${STATUS.borrador.tone}`}>{STATUS.borrador.label}</span></div>
              <p className="mt-3 font-display text-3xl font-semibold">{currency.format(draft.total)}</p>
              <p className="text-[11px] text-muted-foreground">{draft.hours} h{draft.adjustmentTotal ? ` · ajuste ${currency.format(draft.adjustmentTotal)}` : ""}</p>
              <Lines lines={draft.lines} />
              {draft.adjustments.map((item) => <p key={item.id} className="mt-2 rounded-lg bg-muted p-2 text-[11px]">Ajuste sin aplicar: {currency.format(item.amount)} · {item.reason}</p>)}
              {coordination ? <Button size="sm" className="mt-3 w-full rounded-lg" onClick={() => void act(() => issueSettlement(draft.crewMemberId, draft.period), "Liquidación emitida")}>Emitir liquidación</Button> : null}
            </CardContent></Card>
          ))}
          {data.settlements.map((settlement) => (
            <Card key={settlement.id} className="py-0 shadow-soft"><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-semibold">{name(settlement.crewMemberId)}</p><p className="text-[11px] text-muted-foreground">{fortnightLabel(settlement.period)}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${STATUS[settlement.status].tone}`}>{STATUS[settlement.status].label}</span></div>
              <p className="mt-3 font-display text-3xl font-semibold">{currency.format(settlement.total)}</p>
              <p className="text-[11px] text-muted-foreground">{settlement.hours} h{settlement.adjustmentTotal ? ` · incluye ajuste de ${currency.format(settlement.adjustmentTotal)}` : ""}</p>
              <Lines lines={settlement.lines} />
              {coordination ? <div className="mt-3 flex flex-wrap gap-2">{settlement.status === "emitida" ? <Button size="sm" className="rounded-lg" onClick={() => void act(() => paySettlement(settlement.id, "Transferencia"), "Liquidación pagada")}>Registrar pago</Button> : null}<AdjustmentDialog settlement={settlement} /></div> : null}
            </CardContent></Card>
          ))}
        </div>
        {!drafts.length && !data.settlements.length ? <EmptyState title="Sin liquidaciones" description="Aparecen cuando se cierran jornadas con horas reales cargadas." /> : null}
      </section>

      {coordination && withBalance.length ? (
        <section className="mb-8">
          <h2 className="mb-3 font-display text-2xl font-semibold uppercase">Saldos por cobrar</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{withBalance.map((order) => (
            <Card key={order.id} className="py-0 shadow-soft"><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold">{orderTitle(order, data.groups.find((item) => item.id === order.groupId))}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{order.code}{isActiveOrder(order) ? "" : " · cerrada"}</p></div><Link to="/ordenes/$id" params={{ id: order.id }} aria-label={`Abrir ${order.code}`} className="text-muted-foreground hover:text-primary"><ArrowRight className="size-4" /></Link></div>
              <p className="mt-3 font-display text-2xl font-semibold">{currency.format(getBalance(order, data.movements))}</p>
              <div className="mt-2"><MovementDialog order={order} /></div>
            </CardContent></Card>
          ))}</div>
        </section>
      ) : null}

      <section>
        <h2 className="font-display text-2xl font-semibold uppercase">Libro de movimientos</h2>
        <p className="mb-3 text-xs text-muted-foreground">Solo se agregan movimientos. Las correcciones son ajustes.</p>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Buscar movimiento" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar concepto, orden o medio…" className="h-10 bg-card pl-9" /></div><select aria-label="Tipo de movimiento" value={type} onChange={(event) => setType(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm"><option value="todos">Todos</option>{Object.entries(movementTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        {movements.length ? <Card className="overflow-hidden py-0 shadow-soft"><div className="divide-y">{movements.map((movement) => { const order = data.orders.find((item) => item.id === movement.orderId); return (
          <div key={movement.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0"><p className="truncate text-xs font-semibold">{movement.concept}</p><p className="mt-1 truncate text-[10px] text-muted-foreground">{formatDate(movement.date)} · {movementTypeLabels[movement.type]} · {movement.method}{order ? ` · ${order.code}` : ""}{movement.activity && movement.direction === "interno" ? ` · imputado a ${movement.activity}` : ""}</p></div>
            <p className={movement.direction === "entrada" ? "font-display text-lg font-semibold text-success" : "font-display text-lg font-semibold"}>{movement.direction === "entrada" ? "+" : movement.direction === "salida" ? "−" : ""}{currency.format(movement.amount)}</p>
          </div>
        ); })}</div></Card> : <EmptyState title="No hay movimientos" description="Los cobros, devoluciones y liquidaciones registrados aparecen acá." />}
      </section>
    </div>
  );
}
