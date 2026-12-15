import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Clock3, MapPin, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/app/primitives";
import { getOrderShortages } from "@/lib/business";
import { formatDate } from "@/lib/format";
import type { Group, OperationsData, Order } from "@/types";

export function OrderCard({ order, group, data, showResources = true }: { order: Order; group: Group | undefined; data: OperationsData; showResources?: boolean }) {
  const shortages = getOrderShortages(order, data);
  const day = new Date(`${order.date}T12:00:00-03:00`);
  const dayNumber = new Intl.DateTimeFormat("es-AR", { day: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).format(day);
  const month = new Intl.DateTimeFormat("es-AR", { month: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(day).replace(".", "");
  return (
    <Link to="/ordenes/$id" params={{ id: order.id }} className="group block">
      <Card className="border-border/80 py-0 shadow-soft transition-all group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-lifted">
        <CardContent className="p-4 sm:p-5">
          <div className="flex gap-4">
            <div className="flex h-[62px] w-[54px] shrink-0 flex-col items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <span className="font-display text-2xl font-bold leading-none">{dayNumber}</span>
              <span className="mt-1 text-[9px] font-bold uppercase tracking-widest">{month}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{group?.name ?? "Grupo"}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{order.activity} · {order.code}</p>
                </div>
                <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" />{order.startTime}–{order.endTime} hs</span>
                <span className="flex items-center gap-1.5"><Users className="size-3.5" />{order.participants} personas</span>
                <span className="hidden items-center gap-1.5 sm:flex"><MapPin className="size-3.5" />Playa Grande</span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.seaStatus} />
            {showResources ? (shortages.length > 0 && !["liquidada", "rendida", "realizada"].includes(order.status) ? (
              <span className="ml-auto flex items-center gap-1 text-[10px] font-medium text-warning"><AlertTriangle className="size-3.5" />{shortages[0]}</span>
            ) : (
              <span className="ml-auto text-[10px] font-medium text-success">Recursos completos</span>
            )) : <span className="ml-auto text-[10px] font-medium text-muted-foreground">{order.shift}</span>}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function orderDateLabel(order: Order) {
  return `${formatDate(order.date)} · ${order.shift}`;
}
