import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Ban, CalendarClock, HandCoins, Pencil, Plus, UserPlus, Waves, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FormDialog, fieldClass } from "@/components/app/form-dialog";
import { useOperations } from "@/contexts/operations-context";
import { useNow } from "@/hooks/use-now";
import {
  ACTIVITY_RULES,
  INDIVIDUAL_PRICE,
  addDays,
  boardSizeForWeight,
  getBalance,
  getCancellationRefund,
  getSeaStatus,
  toDateKey,
} from "@/lib/business";
import { currency, formatDate } from "@/lib/format";
import {
  SHIFTS,
  WETSUIT_SIZES,
  type Activity,
  type GroupMember,
  type Movement,
  type Order,
  type PaymentMethod,
  type Proposal,
  type SeaReport,
  type Settlement,
  type Shift,
} from "@/types";

const SHIFT_LABELS: Record<Shift, string> = { Mañana: "Mañana · 9 a 12", Mediodía: "Mediodía · 12 a 15", Tarde: "Tarde · 15 a 19" };

export function ShiftSelect({ value, onChange }: { value: Shift; onChange: (shift: Shift) => void }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value as Shift)} className={fieldClass}>
      {SHIFTS.map((shift) => <option key={shift} value={shift}>{SHIFT_LABELS[shift]}</option>)}
    </select>
  );
}

function MethodSelect({ value, onChange }: { value: PaymentMethod; onChange: (method: PaymentMethod) => void }) {
  return (
    <select value={value} onChange={(event) => onChange(event.target.value as PaymentMethod)} className={fieldClass}>
      <option>Transferencia</option>
      <option>Efectivo</option>
    </select>
  );
}

/** Coordinación marca el mar de un turno; alcanza a todas las órdenes de ese turno. */
export function SeaShiftDialog(props: { date?: string; shift?: Shift; label?: string }) {
  // La clave reinicia el formulario si la orden cambió de turno mientras la pantalla seguía abierta.
  return <SeaShiftForm key={`${props.date}|${props.shift}`} {...props} />;
}

function SeaShiftForm({ date, shift, label = "Marcar el mar" }: { date?: string; shift?: Shift; label?: string }) {
  const { data, setSeaReport } = useOperations();
  const now = useNow();
  const [slot, setSlot] = useState({ date: date ?? toDateKey(now), shift: shift ?? ("Mañana" as Shift) });
  const current = data.seaReports.find((item) => item.date === slot.date && item.shift === slot.shift);
  const [status, setStatus] = useState<SeaReport["status"]>(current?.status ?? "apto");
  const [notes, setNotes] = useState(current?.notes ?? "");
  const affected = data.orders.filter((order) => order.date === slot.date && order.shift === slot.shift && ["confirmada", "confirmada_faltantes", "en_alerta", "reprogramada"].includes(order.status)).length;
  return (
    <FormDialog
      trigger={<Button variant="outline" size="sm" className="rounded-xl"><Waves className="size-4" /> {label}</Button>}
      title="Estado del mar"
      description="Lo carga coordinación para un turno completo. No es un pronóstico automático."
      submitLabel="Guardar estado del mar"
      success="Estado del mar guardado para el turno"
      onSubmit={() => setSeaReport({ ...slot, status, notes })}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha"><Input type="date" required value={slot.date} onChange={(event) => setSlot({ ...slot, date: event.target.value })} /></Field>
        <Field label="Turno"><ShiftSelect value={slot.shift} onChange={(value) => setSlot({ ...slot, shift: value })} /></Field>
      </div>
      <Field label="Condición del turno" hint={`${affected} ${affected === 1 ? "orden vigente" : "órdenes vigentes"} en este turno. Las que no puedan salir pasan a «En alerta» y conservan la seña.`}>
        <select value={status} onChange={(event) => setStatus(event.target.value as SeaReport["status"])} className={fieldClass}>
          <option value="apto">Apto</option>
          <option value="restringido">Apto con restricciones (solo Peque Surf y orilla)</option>
          <option value="no_apto">No apto</option>
        </select>
      </Field>
      <Field label="Parte y recomendaciones"><Textarea required value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-24" /></Field>
    </FormDialog>
  );
}

export function MovementDialog({ order }: { order: Order }) {
  const { data } = useOperations();
  return <MovementForm key={getBalance(order, data.movements)} order={order} />;
}

function MovementForm({ order }: { order: Order }) {
  const { data, addMovement } = useOperations();
  const now = useNow();
  const [type, setType] = useState<"cobro" | "ajuste">("cobro");
  const [amount, setAmount] = useState(getBalance(order, data.movements));
  const [concept, setConcept] = useState("Saldo de la jornada");
  const [method, setMethod] = useState<PaymentMethod>("Transferencia");
  const [direction, setDirection] = useState<Movement["direction"]>("entrada");
  const [date, setDate] = useState(toDateKey(now));
  return (
    <FormDialog
      trigger={<Button size="sm" className="rounded-xl"><Plus className="size-4" /> Registrar cobro</Button>}
      title="Registrar movimiento"
      description="Los cobros se cargan a mano. Nada se borra: una corrección es otro movimiento."
      submitLabel="Registrar movimiento"
      success="Movimiento registrado. Queda en el historial."
      onSubmit={() => addMovement({ orderId: order.id, type, concept, amount: Number(amount), method: type === "ajuste" ? "Interno" : method, date, direction })}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo">
          <select value={type} onChange={(event) => setType(event.target.value as "cobro" | "ajuste")} className={fieldClass}><option value="cobro">Cobro</option><option value="ajuste">Ajuste</option></select>
        </Field>
        <Field label="Importe ARS"><Input type="number" min="1" required value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></Field>
      </div>
      <Field label="Concepto"><Input required value={concept} onChange={(event) => setConcept(event.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        {type === "cobro" ? (
          <Field label="Medio"><MethodSelect value={method} onChange={setMethod} /></Field>
        ) : (
          <Field label="Efecto sobre el saldo">
            <select value={direction} onChange={(event) => setDirection(event.target.value as Movement["direction"])} className={fieldClass}><option value="entrada">Baja lo que debe el grupo</option><option value="salida">Sube lo que debe el grupo</option></select>
          </Field>
        )}
        <Field label="Fecha"><Input type="date" required value={date} onChange={(event) => setDate(event.target.value)} /></Field>
      </div>
    </FormDialog>
  );
}

/** La lista se carga desde la solicitud o desde la orden: edad, peso y talle definen el equipo. */
export function MemberDialog({ target, activity, next }: { target: { orderId: string } | { proposalId: string }; activity: Activity; next: number }) {
  const { addMember } = useOperations();
  const rule = ACTIVITY_RULES[activity];
  const empty = { fullName: `Integrante ${next}`, age: rule.minAge ?? 12, weightKg: 50, wetsuitSize: "M", experience: "Primera vez" as GroupMember["experience"], medicalNotes: "" };
  const [form, setForm] = useState(empty);
  const board = boardSizeForWeight(activity, Number(form.weightKg));
  return (
    <FormDialog
      trigger={<Button size="sm" className="rounded-xl" onClick={() => setForm(empty)}><UserPlus className="size-4" /> Agregar integrante</Button>}
      title="Nuevo integrante"
      description="La edad, el peso declarado y el talle definen qué equipo se le reserva."
      submitLabel="Agregar a la lista"
      success="Integrante agregado"
      onSubmit={() => addMember({ ...target, ...form, age: Number(form.age), weightKg: Number(form.weightKg) })}
    >
      <Field label="Nombre o referencia"><Input required value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Edad"><Input type="number" min="4" max="99" required value={form.age} onChange={(event) => setForm({ ...form, age: Number(event.target.value) })} /></Field>
        <Field label="Peso kg"><Input type="number" min="12" max="160" required value={form.weightKg} onChange={(event) => setForm({ ...form, weightKg: Number(event.target.value) })} /></Field>
        <Field label="Talle de traje">
          <select value={form.wetsuitSize} onChange={(event) => setForm({ ...form, wetsuitSize: event.target.value })} className={fieldClass}>{WETSUIT_SIZES.map((size) => <option key={size}>{size}</option>)}</select>
        </Field>
      </div>
      <p className="rounded-xl bg-secondary p-3 text-xs text-secondary-foreground">
        {board ? `Por su peso le corresponde una ${rule.board === "SUP" ? "tabla de SUP" : "tabla"} de ${board}.` : "Aguas abiertas no usa tabla: se le reserva traje y boya."}
      </p>
      <Field label="Experiencia">
        <select value={form.experience} onChange={(event) => setForm({ ...form, experience: event.target.value as GroupMember["experience"] })} className={fieldClass}><option>Primera vez</option><option>Principiante</option><option>Intermedio</option><option>Avanzado</option></select>
      </Field>
      <Field label="Notas de salud (opcional)"><Input value={form.medicalNotes} onChange={(event) => setForm({ ...form, medicalNotes: event.target.value })} /></Field>
    </FormDialog>
  );
}

/** Registrar la seña crea la orden y reserva equipo y cuadrilla en una sola operación. */
export function DepositDialog({ proposal }: { proposal: Proposal }) {
  const { registerDeposit } = useOperations();
  const navigate = useNavigate();
  const [method, setMethod] = useState<PaymentMethod>("Transferencia");
  return (
    <FormDialog
      trigger={<Button className="w-full rounded-xl"><HandCoins className="size-4" /> Registrar seña</Button>}
      title="Registrar la seña"
      description="Con la seña el precio queda congelado y se reservan equipo y cuadrilla para el turno."
      submitLabel={`Registrar ${currency.format(proposal.depositAmount)} y confirmar`}
      success="Seña registrada. Revisá el estado y los faltantes de la orden."
      onSubmit={async () => {
        const orderId = await registerDeposit(proposal.id, method);
        await navigate({ to: "/ordenes/$id", params: { id: orderId } });
      }}
    >
      <div className="rounded-xl bg-secondary p-4 text-secondary-foreground">
        <p className="text-xs">Seña del 40 % sobre {currency.format(proposal.total)}</p>
        <p className="font-display text-4xl font-semibold">{currency.format(proposal.depositAmount)}</p>
      </div>
      <Field label="Medio de cobro"><MethodSelect value={method} onChange={setMethod} /></Field>
      <p className="text-xs text-muted-foreground">Si falta equipo o profes, queda «Confirmada con faltantes» y sin reservas parciales. Al resolver y reintentar se asigna todo junto.</p>
    </FormDialog>
  );
}

/** Reprograma por el mar (una vez, sin costo) o mueve de turno una orden con faltantes. */
export function RescheduleDialog({ order }: { order: Order }) {
  return <RescheduleForm key={`${order.date}|${order.shift}|${order.status}`} order={order} />;
}

function RescheduleForm({ order }: { order: Order }) {
  const { data, rescheduleOrder } = useOperations();
  const now = useNow();
  const bySea = order.status === "en_alerta";
  const [date, setDate] = useState(addDays(toDateKey(now) > order.date ? toDateKey(now) : order.date, 1));
  const [shift, setShift] = useState<Shift>(order.shift);
  const sea = getSeaStatus({ date, shift }, data.seaReports);
  return (
    <FormDialog
      trigger={<Button size="sm" className="rounded-xl"><CalendarClock className="size-4" /> {bySea ? "Reprogramar sin costo" : "Mover de turno"}</Button>}
      title={bySea ? "Reprogramar la jornada" : "Mover de turno"}
      description={bySea ? "Una sola reprogramación sin costo. El turno nuevo tiene que tener equipo y cuadrilla completos." : "Libera lo reservado y vuelve a reservar todo en el turno que elijas, si tiene cupo completo."}
      submitLabel="Confirmar el nuevo turno"
      success="Orden reprogramada con su reserva completa"
      onSubmit={() => rescheduleOrder(order.id, date, shift)}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nueva fecha"><Input type="date" required min={toDateKey(now)} value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Turno"><ShiftSelect value={shift} onChange={setShift} /></Field>
      </div>
      <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
        {formatDate(date)} · {shift}: {sea === "pendiente" ? "mar todavía sin evaluar" : sea === "apto" ? "mar apto" : sea === "restringido" ? "apto con restricciones" : "mar no apto"}. El precio de {currency.format(order.total)} no cambia.
      </p>
    </FormDialog>
  );
}

export function CancelDialog({ order }: { order: Order }) {
  const { data, cancelOrder } = useOperations();
  const now = useNow();
  const refund = getCancellationRefund(order, data.movements, now);
  return (
    <FormDialog
      trigger={<Button variant="outline" size="sm" className="rounded-xl"><Ban className="size-4" /> Cancelación del grupo</Button>}
      title="Cancelar la orden"
      description="El grupo cancela. Se libera el equipo y la cuadrilla del turno."
      submitLabel={refund.amount ? `Cancelar y devolver ${currency.format(refund.amount)}` : "Cancelar sin devolución"}
      success="Orden cancelada. La devolución quedó en el libro."
      onSubmit={() => cancelOrder(order.id)}
    >
      <div className="rounded-xl bg-warning-soft p-4">
        <p className="text-xs text-warning">Devolución de la seña según la anticipación</p>
        <p className="font-display text-4xl font-semibold">{Math.round(refund.rate * 100)} % · {currency.format(refund.amount)}</p>
      </div>
      <ul className="space-y-1 text-xs text-muted-foreground">
        <li>Con más de 7 días: 100 % de la seña.</li>
        <li>Entre 7 y 2 días: 50 %.</li>
        <li>Con menos de 48 horas: no se devuelve.</li>
      </ul>
    </FormDialog>
  );
}

/** Las clases individuales también reservan equipo y profe: un profe por alumno, 50 minutos, desde los 4 años. */
export function IndividualClassDialog() {
  const { createIndividualClass } = useOperations();
  const navigate = useNavigate();
  const now = useNow();
  const [form, setForm] = useState({ studentName: "Alumno", activity: "Surf en grupo" as Activity, date: addDays(toDateKey(now), 1), shift: "Mañana" as Shift, age: 20, weightKg: 65, wetsuitSize: "M" });
  return (
    <FormDialog
      trigger={<Button variant="outline" className="rounded-xl"><Plus className="size-4" /> Clase individual</Button>}
      title="Clase individual"
      description="Un profe por alumno, 50 minutos, desde los 4 años. Reserva tabla, traje y profe del turno."
      submitLabel={`Confirmar clase · ${currency.format(INDIVIDUAL_PRICE)}`}
      success="Clase individual cargada con su reserva"
      onSubmit={async () => {
        const orderId = await createIndividualClass({ ...form, age: Number(form.age), weightKg: Number(form.weightKg) });
        await navigate({ to: "/ordenes/$id", params: { id: orderId } });
      }}
    >
      <Field label="Alumno"><Input required value={form.studentName} onChange={(event) => setForm({ ...form, studentName: event.target.value })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Disciplina">
          <select value={form.activity} onChange={(event) => setForm({ ...form, activity: event.target.value as Activity })} className={fieldClass}><option value="Surf en grupo">Surf</option><option value="SUP">SUP</option></select>
        </Field>
        <Field label="Fecha"><Input type="date" required min={toDateKey(now)} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></Field>
        <Field label="Turno"><ShiftSelect value={form.shift} onChange={(shift) => setForm({ ...form, shift })} /></Field>
        <Field label="Edad"><Input type="number" min="4" max="99" required value={form.age} onChange={(event) => setForm({ ...form, age: Number(event.target.value) })} /></Field>
        <Field label="Peso kg"><Input type="number" min="12" max="160" required value={form.weightKg} onChange={(event) => setForm({ ...form, weightKg: Number(event.target.value) })} /></Field>
        <Field label="Talle de traje">
          <select value={form.wetsuitSize} onChange={(event) => setForm({ ...form, wetsuitSize: event.target.value })} className={fieldClass}>{WETSUIT_SIZES.map((size) => <option key={size}>{size}</option>)}</select>
        </Field>
      </div>
    </FormDialog>
  );
}

export function DamageDialog({ orderId, label = "Informar daño" }: { orderId?: string; label?: string }) {
  const { data, reportDamage } = useOperations();
  const reservedIds = orderId ? data.reservations.filter((item) => item.orderId === orderId).map((item) => item.itemId) : null;
  const items = data.inventory.filter((item) => item.status === "disponible" && (!reservedIds || reservedIds.includes(item.id)));
  const [itemId, setItemId] = useState("");
  const [description, setDescription] = useState("");
  const [repairCost, setRepairCost] = useState(15000);
  return (
    <FormDialog
      trigger={<Button variant={orderId ? "outline" : "default"} size={orderId ? "sm" : "default"} className="rounded-xl"><Wrench className="size-4" /> {label}</Button>}
      title="Informar un daño"
      description="La unidad pasa a «En reparación» y no se reserva hasta que se repara."
      submitLabel="Informar y retirar de uso"
      success="Daño informado. La unidad quedó en reparación."
      onSubmit={async () => {
        await reportDamage({ itemId: itemId || (items[0]?.id ?? ""), orderId: orderId ?? null, description, repairCost: Number(repairCost) });
        setDescription("");
      }}
    >
      <Field label="Equipo">
        <select required value={itemId || (items[0]?.id ?? "")} onChange={(event) => setItemId(event.target.value)} className={fieldClass}>
          {items.map((item) => <option key={item.id} value={item.id}>{item.assetCode} · {item.name} · {item.size}</option>)}
        </select>
      </Field>
      <Field label="Qué se dañó"><Textarea required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Parte afectada, gravedad y si falta algo…" /></Field>
      <Field label="Costo de reparación ARS"><Input type="number" min="0" required value={repairCost} onChange={(event) => setRepairCost(Number(event.target.value))} /></Field>
    </FormDialog>
  );
}

/** Una liquidación emitida no se edita: el ajuste entra en la siguiente del mismo profe. */
export function AdjustmentDialog({ settlement }: { settlement: Settlement }) {
  const { addSettlementAdjustment } = useOperations();
  const [amount, setAmount] = useState(0);
  const [reason, setReason] = useState("");
  return (
    <FormDialog
      trigger={<Button variant="outline" size="sm" className="rounded-lg"><Pencil className="size-3" /> Corregir con ajuste</Button>}
      title="Ajuste de liquidación"
      description="La liquidación emitida queda como está. El ajuste se suma o se resta en la siguiente."
      submitLabel="Cargar ajuste para la siguiente"
      success="Ajuste cargado para la próxima liquidación"
      onSubmit={async () => {
        await addSettlementAdjustment(settlement.id, Number(amount), reason);
        setReason("");
        setAmount(0);
      }}
    >
      <Field label="Importe ARS" hint="Positivo si se le debe al profe, negativo si se le pagó de más."><Input type="number" required value={amount} onChange={(event) => setAmount(Number(event.target.value))} /></Field>
      <Field label="Motivo"><Textarea required value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
    </FormDialog>
  );
}

/** Cambio propuesto por quien no puede aplicarlo: lo revisa otra persona de coordinación. */
export function ChangeDialog({ order, member }: { order: Order; member?: GroupMember }) {
  const { proposeChange } = useOperations();
  const now = useNow();
  const [wetsuitSize, setWetsuitSize] = useState(member?.wetsuitSize ?? "M");
  const [date, setDate] = useState(addDays(toDateKey(now) > order.date ? toDateKey(now) : order.date, 1));
  const [shift, setShift] = useState<Shift>(order.shift);
  const [reason, setReason] = useState("");
  return (
    <FormDialog
      trigger={<Button variant="outline" size="sm" className="rounded-lg">{member ? "Proponer otro talle" : order.status === "en_alerta" ? "Elegir otra fecha" : "Proponer otro turno"}</Button>}
      title={member ? "Proponer cambio de talle" : "Proponer cambio de turno"}
      description="El cambio no se aplica solo: queda pendiente hasta que coordinación lo revise."
      submitLabel="Enviar a revisión"
      success="Cambio enviado a revisión"
      onSubmit={async () => {
        await proposeChange(member ? { kind: "cambiar_talle", orderId: order.id, memberId: member.id, wetsuitSize, reason } : { kind: "mover_turno", orderId: order.id, date, shift, reason });
        setReason("");
      }}
    >
      {member ? (
        <Field label={`Talle para ${member.fullName}`}>
          <select value={wetsuitSize} onChange={(event) => setWetsuitSize(event.target.value)} className={fieldClass}>{WETSUIT_SIZES.map((size) => <option key={size}>{size}</option>)}</select>
        </Field>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha propuesta"><Input type="date" required min={toDateKey(now)} value={date} onChange={(event) => setDate(event.target.value)} /></Field>
          <Field label="Turno"><ShiftSelect value={shift} onChange={setShift} /></Field>
        </div>
      )}
      <Field label="Motivo"><Textarea required value={reason} onChange={(event) => setReason(event.target.value)} /></Field>
    </FormDialog>
  );
}
