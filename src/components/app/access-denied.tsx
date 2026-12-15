import { Link } from "@tanstack/react-router";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import { roleLabels } from "@/lib/format";

export function AccessDenied() {
  const { profile } = useAuth();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-warning-soft text-warning"><ShieldX className="size-7" /></div>
      <h1 className="mt-5 font-display text-4xl font-semibold uppercase">Esta sección no corresponde a tu rol</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">Estás navegando como {roleLabels[profile.role]}. El acceso también está protegido en la base de datos.</p>
      <Button asChild className="mt-6 rounded-xl"><Link to="/inicio">Volver a mi panel</Link></Button>
    </div>
  );
}
