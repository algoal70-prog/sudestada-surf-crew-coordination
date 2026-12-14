import { Waves } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={cn(
        "relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl",
        inverse ? "bg-sidebar-primary text-sidebar-primary-foreground" : "bg-primary text-primary-foreground",
      )}>
        <Waves className="size-6" strokeWidth={2.2} />
        <span className={cn("absolute bottom-1 right-1 size-1.5 rounded-full", inverse ? "bg-sidebar-primary-foreground" : "bg-primary-foreground")} />
      </div>
      {!compact ? (
        <div className="leading-none">
          <p className={cn("font-display text-[25px] font-bold uppercase tracking-[0.025em]", inverse ? "text-sidebar-foreground" : "text-foreground")}>Sudestada</p>
          <p className={cn("mt-1 text-[8px] font-bold uppercase tracking-[0.24em]", inverse ? "text-sidebar-foreground/60" : "text-muted-foreground")}>Escuela de Surf</p>
        </div>
      ) : null}
    </div>
  );
}
