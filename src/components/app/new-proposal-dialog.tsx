import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Calculator, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOperations, type NewProposalInput } from "@/contexts/operations-context";
import { calculateBudget } from "@/lib/business";
import { currency } from "@/lib/format";
import { ACTIVITIES, type Activity } from "@/types";

const fieldClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20";

export function NewProposalDialog() {
  const { data, createProposal } = useOperations();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [newGroup, setNewGroup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    groupId: data.groups[0]?.id ?? "",
    name: "",
    kind: "Colegio" as "Colegio" | "Empresa" | "Familias" | "Club",
    contactName: "",
    email: "",
    phone: "",
    ageRange: "",
    activity: "Surf en grupo" as Activity,
    requestedDate: "2026-12-23",
    shift: "Mañana" as "Mañana" | "Tarde",
    participants: 20,
    blocks: 1,
    notes: "",
  });
  const budget = calculateBudget(Number(form.participants) || 1, form.activity, Number(form.blocks));

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const input: NewProposalInput = {
      groupId: newGroup ? undefined : form.groupId,
      newGroup: newGroup
        ? { name: form.name, kind: form.kind, contactName: form.contactName, email: form.email, phone: form.phone, ageRange: form.ageRange }
        : undefined,
      activity: form.activity,
      requestedDate: form.requestedDate,
      shift: form.shift,
      participants: Number(form.participants),
      blocks: Number(form.blocks),
      notes: form.notes,
    };
    try {
      const id = await createProposal(input);
      toast.success("Propuesta creada y presupuestada");
      setOpen(false);
      await navigate({ to: "/propuestas/$id", params: { id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear la propuesta");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="rounded-xl"><Plus className="size-4" /> Nueva propuesta</Button></DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-2xl">
        <DialogHeader><DialogTitle className="font-display text-3xl uppercase">Nueva consulta</DialogTitle><DialogDescription>Cargá el pedido y obtené el presupuesto según actividad y bloques.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-5 pt-2">
          <div className="grid grid-cols-2 rounded-xl bg-muted p-1">
            <button type="button" onClick={() => setNewGroup(false)} className={!newGroup ? "rounded-lg bg-card px-3 py-2 text-xs font-semibold shadow-soft" : "px-3 py-2 text-xs text-muted-foreground"}>Grupo existente</button>
            <button type="button" onClick={() => setNewGroup(true)} className={newGroup ? "rounded-lg bg-card px-3 py-2 text-xs font-semibold shadow-soft" : "px-3 py-2 text-xs text-muted-foreground"}>Nuevo grupo</button>
          </div>
          {!newGroup ? (
            <div className="space-y-2"><Label>Colegio, empresa o grupo</Label><select required value={form.groupId} onChange={(event) => update("groupId", event.target.value)} className={fieldClass}>{data.groups.map((group) => <option key={group.id} value={group.id}>{group.name} · {group.kind}</option>)}</select></div>
          ) : (
            <div className="grid gap-4 rounded-2xl bg-muted/60 p-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2"><Label>Nombre del grupo</Label><Input required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Ej. Colegio del Mar" /></div>
              <div className="space-y-2"><Label>Tipo</Label><select value={form.kind} onChange={(event) => update("kind", event.target.value as typeof form.kind)} className={fieldClass}><option>Colegio</option><option>Empresa</option><option>Familias</option><option>Club</option></select></div>
              <div className="space-y-2"><Label>Rango de edad</Label><Input required value={form.ageRange} onChange={(event) => update("ageRange", event.target.value)} placeholder="Ej. 10 a 14 años" /></div>
              <div className="space-y-2"><Label>Persona de contacto</Label><Input required value={form.contactName} onChange={(event) => update("contactName", event.target.value)} /></div>
              <div className="space-y-2"><Label>Teléfono</Label><Input required value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+54 9…" /></div>
              <div className="space-y-2 sm:col-span-2"><Label>Email de contacto</Label><Input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2"><Label>Actividad</Label><select value={form.activity} onChange={(event) => update("activity", event.target.value as Activity)} className={fieldClass}>{ACTIVITIES.map((activity) => <option key={activity}>{activity}</option>)}</select></div>
            <div className="space-y-2"><Label>Fecha solicitada</Label><Input type="date" required value={form.requestedDate} onChange={(event) => update("requestedDate", event.target.value)} /></div>
            <div className="space-y-2"><Label>Turno</Label><select value={form.shift} onChange={(event) => update("shift", event.target.value as "Mañana" | "Tarde")} className={fieldClass}><option>Mañana</option><option>Tarde</option></select></div>
            <div className="space-y-2"><Label>Participantes</Label><Input type="number" min="1" max="200" required value={form.participants} onChange={(event) => update("participants", Number(event.target.value))} /></div>
            <div className="space-y-2"><Label>Bloques de actividad</Label><Input type="number" min="1" max="3" required value={form.blocks} onChange={(event) => update("blocks", Number(event.target.value))} /></div>
          </div>
          <div className="space-y-2"><Label>Notas del pedido</Label><Textarea value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Edades, experiencia, necesidades especiales…" /></div>
          <div className="flex items-center justify-between rounded-2xl bg-secondary p-4">
            <div className="flex items-center gap-2 text-secondary-foreground"><Calculator className="size-5" /><div><p className="text-xs">Presupuesto estimado</p><p className="text-[10px] opacity-70">{currency.format(budget.unitPrice)} por persona</p></div></div>
            <p className="font-display text-3xl font-semibold text-secondary-foreground">{currency.format(budget.total)}</p>
          </div>
          <Button type="submit" disabled={saving} className="h-11 w-full rounded-xl">{saving ? "Guardando…" : "Crear propuesta y presupuesto"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
