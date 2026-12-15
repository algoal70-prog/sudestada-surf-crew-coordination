import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export const fieldClass =
  "h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20";

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block space-y-1.5 ${className ?? ""}`}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

/** Diálogo con formulario: se cierra al guardar y muestra el motivo si la regla rechaza la acción. */
export function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  success,
  onSubmit,
  disabled,
  wide,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  submitLabel: string;
  success: string;
  onSubmit: () => Promise<unknown>;
  disabled?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit();
      toast.success(success);
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No pudimos guardar. Revisá los datos y volvé a intentar.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={`max-h-[92vh] overflow-y-auto rounded-2xl ${wide ? "sm:max-w-2xl" : ""}`}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl uppercase">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {children}
          <Button type="submit" disabled={saving || disabled} className="h-11 w-full rounded-xl">
            {saving ? "Guardando…" : submitLabel}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Ejecuta una acción directa y avisa el resultado. */
export async function act(action: () => Promise<unknown>, success: string) {
  try {
    await action();
    toast.success(success);
  } catch (error) {
    toast.error(error instanceof Error ? error.message : "No pudimos completar la acción. Revisá los datos y volvé a intentar.");
  }
}
