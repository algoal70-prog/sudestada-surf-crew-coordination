import { useState } from "react";
import { Plus, Waves } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOperations } from "@/contexts/operations-context";
import { getBalance } from "@/lib/business";
import { currency } from "@/lib/format";
import type { GroupMember, Movement, Order, SeaStatus } from "@/types";

export function SeaStatusDialog({ order }: { order: Order }) {
  const { updateSeaStatus } = useOperations();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<SeaStatus>(order.seaStatus);
  const [notes, setNotes] = useState(order.seaNotes);
  const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await updateSeaStatus(order.id, status, notes);
      toast.success("Parte del mar actualizado");
      setOpen(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo actualizar"); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="outline" size="sm" className="rounded-xl"><Waves className="size-4" /> Actualizar mar</Button></DialogTrigger><DialogContent className="rounded-2xl"><DialogHeader><DialogTitle className="font-display text-3xl uppercase">Parte del mar</DialogTitle><DialogDescription>Lo carga coordinación. No es un pronóstico automático.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="space-y-2"><Label>Condición para esta jornada</Label><select value={status} onChange={(event) => setStatus(event.target.value as SeaStatus)} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="pendiente">Sin evaluar</option><option value="apto">Apto</option><option value="restringido">Restringido</option><option value="suspendido">Salida suspendida</option></select></div><div className="space-y-2"><Label>Parte y recomendaciones</Label><Textarea required value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-28" /></div><Button type="submit" disabled={saving} className="w-full rounded-xl">{saving ? "Guardando…" : "Guardar parte del mar"}</Button></form></DialogContent></Dialog>;
}

export function MovementDialog({ order }: { order: Order }) {
  const { data, addMovement } = useOperations();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<Movement["type"]>("cobro");
  const [amount, setAmount] = useState(getBalance(order, data.movements));
  const [concept, setConcept] = useState("Cobro de jornada");
  const [method, setMethod] = useState<Movement["method"]>("Transferencia");
  const [direction, setDirection] = useState<Movement["direction"]>("entrada");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await addMovement({ orderId: order.id, type, concept, amount: Number(amount), method, date, direction: type === "cobro" ? "entrada" : type === "factura" ? "informativo" : type === "ajuste" ? direction : "salida" });
      toast.success("Movimiento registrado. Queda en el historial.");
      setOpen(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo registrar"); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button variant="outline" size="sm" className="rounded-xl"><Plus className="size-4" /> Registrar movimiento</Button></DialogTrigger><DialogContent className="rounded-2xl"><DialogHeader><DialogTitle className="font-display text-3xl uppercase">Nuevo movimiento</DialogTitle><DialogDescription>Registro manual e inmutable. Para corregir, cargá un ajuste.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Tipo</Label><select value={type} onChange={(event) => setType(event.target.value as Movement["type"])} className="h-11 w-full rounded-md border bg-background px-3 text-sm"><option value="cobro">Cobro</option><option value="factura">Factura interna</option><option value="ajuste">Ajuste</option><option value="liquidacion">Liquidación</option></select></div><div className="space-y-2"><Label>Importe ARS</Label><Input type="number" min="1" required value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></div></div><div className="space-y-2"><Label>Concepto</Label><Input required value={concept} onChange={(event) => setConcept(event.target.value)} /></div>{type === "ajuste" ? <div className="space-y-2"><Label>Sentido del ajuste</Label><select value={direction} onChange={(event) => setDirection(event.target.value as Movement["direction"])} className="h-11 w-full rounded-md border bg-background px-3 text-sm"><option value="entrada">A favor del grupo · reduce el saldo</option><option value="salida">A favor de Sudestada · aumenta el saldo</option></select></div> : null}<div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Medio</Label><select value={method} onChange={(event) => setMethod(event.target.value as Movement["method"])} className="h-11 w-full rounded-md border bg-background px-3 text-sm"><option>Transferencia</option><option>Efectivo</option><option>Interno</option></select></div><div className="space-y-2"><Label>Fecha</Label><Input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></div></div><Button type="submit" disabled={saving} className="w-full rounded-xl">{saving ? "Registrando…" : `Registrar ${currency.format(Number(amount) || 0)}`}</Button></form></DialogContent></Dialog>;
}

export function MemberDialog({ orderId }: { orderId: string }) {
  const { addMember } = useOperations();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: "", age: 12, wetsuitSize: "M", experience: "Primera vez" as GroupMember["experience"], medicalNotes: "" });
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try { await addMember({ ...form, age: Number(form.age), orderId }); toast.success("Integrante agregado"); setForm({ fullName: "", age: 12, wetsuitSize: "M", experience: "Primera vez", medicalNotes: "" }); setOpen(false); }
    catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo agregar"); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button size="sm" className="rounded-xl"><Plus className="size-4" /> Agregar integrante</Button></DialogTrigger><DialogContent className="rounded-2xl"><DialogHeader><DialogTitle className="font-display text-3xl uppercase">Nuevo integrante</DialogTitle><DialogDescription>Datos para preparar equipo y cuidar al grupo.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div className="space-y-2"><Label>Nombre y apellido</Label><Input required value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Edad</Label><Input type="number" min="4" max="99" required value={form.age} onChange={(event) => setForm({ ...form, age: Number(event.target.value) })} /></div><div className="space-y-2"><Label>Talle de traje</Label><select value={form.wetsuitSize} onChange={(event) => setForm({ ...form, wetsuitSize: event.target.value })} className="h-11 w-full rounded-md border bg-background px-3 text-sm">{["8", "10", "12", "S", "M", "L", "XL"].map((size) => <option key={size}>{size}</option>)}</select></div></div><div className="space-y-2"><Label>Experiencia</Label><select value={form.experience} onChange={(event) => setForm({ ...form, experience: event.target.value as GroupMember["experience"] })} className="h-11 w-full rounded-md border bg-background px-3 text-sm"><option>Primera vez</option><option>Principiante</option><option>Intermedio</option><option>Avanzado</option></select></div><div className="space-y-2"><Label>Consideraciones de salud (opcional)</Label><Textarea value={form.medicalNotes} onChange={(event) => setForm({ ...form, medicalNotes: event.target.value })} placeholder="Solo lo necesario para la seguridad del participante." /></div><Button type="submit" disabled={saving} className="w-full rounded-xl">{saving ? "Guardando…" : "Agregar a la lista"}</Button></form></DialogContent></Dialog>;
}
