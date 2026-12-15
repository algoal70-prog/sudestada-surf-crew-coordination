import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowRight, Clock3, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/app/primitives";
import { useNow } from "@/hooks/use-now";
import { getOrderShortages, getOrderStatus, getSeaStatus } from "@/lib/business";
import { orderActivity, orderTitle } from "@/lib/format";
import type { Group, OperationsData, Order } from "@/types";

export function OrderCard({ order, group, data, showResources = true }: { order: Order; group: Group | undefined; data: OperationsData; showResources?: boolean }) {
  const now = useNow();
  const status = getOrderStatus(order, now);
  const open = !["cerrada", "cancelada"].includes(order.status);
  const shortages = showResources && open ? getOrderShortages(order, data) : [];
  const day = new Date(`${order.date}T12:00:00-03:00`);
  const dayNumber = new Intl.DateTimeFormat("es-AR", { day: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).format(day);
  const month = new Intl.DateTimeFormat("es-AR", { month: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(day).replace(".", "");
  return (
    <Link to="/ordenes/$id" params={{ id: order.id }} className="group block">
      <Card className="border-border bg-card py-0 shadow-soft transition-all group-hover:-translate-y-0.5 group-hover:border-primary group-hover:shadow-lifted">
        <CardContent className="p-4 sm:p-5">
          <div className="flex gap-4">
            <div className="flex h-[62px] w-[54px] shrink-0 flex-col items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <span className="font-display text-2xl font-bold leading-none">{dayNumber}</span>
              <span className="mt-1 text-[9px] font-bold uppercase tracking-widest">{month}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold">{orderTitle(order, group)}</p>
                  <p className="mt-0.5 truncate text-xs font-medium text-foreground/65">{orderActivity(order)} · {order.code}</p>
                </div>
                <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><Clock3 className="size-3.5" />{order.shift} · {order.startTime}–{order.endTime}</span>
                <span className="flex items-center gap-1.5"><Users className="size-3.5" />{order.participants} {order.participants === 1 ? "integrante" : "integrantes"}</span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            <StatusBadge status={status} />
            {open ? <StatusBadge status={getSeaStatus(order, data.seaReports)} /> : null}
            {shortages[0] ? <span className="flex w-full items-center gap-1 text-[11px] font-medium"><AlertTriangle className="size-3.5 text-accent" />{shortages[0]}{shortages.length > 1 ? ` y ${shortages.length - 1} más` : ""}</span> : null}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
