import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CircleDollarSign, HandCoins, ReceiptText, Search, WalletCards } from "lucide-react";
import { AccessDenied } from "@/components/app/access-denied";
import { EmptyState, PageHeader, StatCard } from "@/components/app/primitives";
import { MovementDialog } from "@/components/app/order-dialogs";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useVisibleData } from "@/hooks/use-visible-data";
import { getBalance } from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/facturacion")({
  component: BillingPage,
  head: () => pageHead("Facturación y cobranzas", "Libro inmutable de facturación interna, cobros manuales, ajustes y liquidaciones de cuadrilla."),
});

function BillingPage() {
  const { data, profile } = useVisibleData();
  const [search, setSearch] = useState("");
  const [type, setType] = useState("todos");
  const movements = useMemo(() => data.movements.filter((movement) => {
    const order = data.orders.find((item) => item.id === movement.orderId);
    return `${movement.concept} ${order?.code} ${movement.method}`.toLowerCase().includes(search.toLowerCase()) && (type === "todos" || movement.type === type);
  }), [data, search, type]);
  if (!["coordinacion", "profe"].includes(profile.role)) return <AccessDenied />;
  const collected = data.movements.filter((item) => item.type === "cobro").reduce((sum, item) => sum + item.amount, 0);
  const payouts = data.movements.filter((item) => item.type === "liquidacion").reduce((sum, item) => sum + item.amount, 0);
  const pending = data.orders.reduce((sum, order) => sum + getBalance(order, data.movements), 0);
  const toSettle = data.assignments.filter((item) => !item.settled).reduce((sum, item) => sum + item.amount, 0);

  return <div className="animate-rise-in"><PageHeader eyebrow="Cada peso deja rastro" title={profile.role === "profe" ? "Mi liquidación" : "Facturación y cobranzas"} description={profile.role === "profe" ? "Jornadas asignadas, importes y liquidaciones registradas por coordinación." : "Facturación interna, cobros manuales y liquidaciones. Nada se borra."} />
    {profile.role === "profe" ? <div className="mb-6 grid grid-cols-3 gap-3"><StatCard label="Liquidado" value={currency.format(payouts)} detail="Pagos registrados" icon={<HandCoins className="size-4" />} tone="success" /><StatCard label="Por liquidar" value={currency.format(toSettle)} detail="Tus asignaciones" icon={<ReceiptText className="size-4" />} tone="warning" /><StatCard label="Jornadas" value={String(data.orders.length)} detail="En tu historial" icon={<CircleDollarSign className="size-4" />} /></div> : <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatCard label="Cobrado" value={currency.format(collected)} detail="Entradas registradas" icon={<CircleDollarSign className="size-4" />} tone="success" /><StatCard label="Por cobrar" value={currency.format(pending)} detail="Saldo de órdenes" icon={<WalletCards className="size-4" />} tone="warning" /><StatCard label="Liquidado" value={currency.format(payouts)} detail="Pagos a cuadrilla" icon={<HandCoins className="size-4" />} /><StatCard label="Por liquidar" value={currency.format(toSettle)} detail="Asignaciones pendientes" icon={<ReceiptText className="size-4" />} /></div>}
    {profile.role === "coordinacion" ? <section className="mb-6"><div className="mb-3 flex items-center justify-between"><h2 className="font-display text-2xl font-semibold uppercase">Saldos por jornada</h2><span className="text-xs text-muted-foreground">Cobro manual</span></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">{data.orders.map((order) => { const balance = getBalance(order, data.movements); const group = data.groups.find((item) => item.id === order.groupId); return <Card key={order.id} className="py-0 shadow-soft"><CardContent className="p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-xs font-semibold">{group?.name}</p><p className="mt-0.5 text-[10px] text-muted-foreground">{order.code}</p></div><Link to="/ordenes/$id" params={{ id: order.id }} className="text-muted-foreground hover:text-primary"><ArrowRight className="size-4" /></Link></div><div className="mt-4 flex items-end justify-between"><div><p className="text-[10px] text-muted-foreground">Saldo</p><p className={balance ? "font-display text-2xl font-semibold text-warning" : "font-display text-2xl font-semibold text-success"}>{currency.format(balance)}</p></div>{balance > 0 ? <MovementDialog order={order} /> : <span className="rounded-full bg-success-soft px-2 py-1 text-[10px] font-semibold text-success">Al día</span>}</div></CardContent></Card>; })}</div></section> : null}
    <section><div className="mb-3"><h2 className="font-display text-2xl font-semibold uppercase">Libro de movimientos</h2><p className="text-xs text-muted-foreground">Historial de solo inserción · Las correcciones son ajustes</p></div><div className="mb-4 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar concepto, orden o medio…" className="h-10 bg-card pl-9" /></div><select value={type} onChange={(event) => setType(event.target.value)} className="h-10 rounded-md border bg-card px-3 text-sm"><option value="todos">Todos los movimientos</option><option value="cobro">Cobros</option><option value="factura">Facturas internas</option><option value="liquidacion">Liquidaciones</option><option value="ajuste">Ajustes</option></select></div>
      {movements.length ? <Card className="overflow-hidden py-0 shadow-soft"><div className="hidden grid-cols-[0.65fr_1.4fr_0.65fr_0.65fr_0.7fr] gap-4 border-b bg-muted/60 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground md:grid"><span>Fecha</span><span>Concepto</span><span>Tipo</span><span>Medio</span><span className="text-right">Importe</span></div><div className="divide-y">{movements.map((movement) => { const order = data.orders.find((item) => item.id === movement.orderId); return <div key={movement.id} className="grid grid-cols-2 gap-2 px-4 py-4 sm:px-5 md:grid-cols-[0.65fr_1.4fr_0.65fr_0.65fr_0.7fr] md:items-center md:gap-4"><div><p className="text-xs font-medium">{formatDate(movement.date)}</p><p className="mt-1 text-[10px] text-muted-foreground md:hidden">{movement.method}</p></div><div><p className="text-xs font-semibold">{movement.concept}</p><p className="mt-1 text-[10px] text-muted-foreground">{order?.code}</p></div><p className="text-xs capitalize text-muted-foreground">{movement.type}</p><p className="hidden text-xs text-muted-foreground md:block">{movement.method}</p><p className={movement.direction === "entrada" ? "text-right font-display text-xl font-semibold text-success" : movement.direction === "salida" ? "text-right font-display text-xl font-semibold text-destructive" : "text-right font-display text-xl font-semibold"}>{movement.direction === "entrada" ? "+" : movement.direction === "salida" ? "−" : ""}{currency.format(movement.amount)}</p></div>; })}</div></Card> : <EmptyState title="No hay movimientos" description="Los cobros y liquidaciones registrados van a aparecer acá." />}</section>
  </div>;
}
