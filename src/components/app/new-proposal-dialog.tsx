import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Calculator, CopyPlus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ShiftSelect } from "@/components/app/dialogs";
import { Field, FormDialog, fieldClass } from "@/components/app/form-dialog";
import type { NewProposalInput } from "@/contexts/operations-context";
import { useVisibleData } from "@/hooks/use-visible-data";
import { useNow } from "@/hooks/use-now";
import { ACTIVITY_RULES, addDays, calculateBudget, getBlockSchedule, getCrewRequirements, toDateKey, validateRequest } from "@/lib/business";
import { currency } from "@/lib/format";
import { ACTIVITIES, GROUP_KINDS, type Activity, type Group, type Proposal, type Shift } from "@/types";

function withGuidance(error: string) {
  if (error.includes("integrantes")) return `${error}. Ajustá la cantidad o elegí otra disciplina.`;
  if (error.toLowerCase().includes("edad")) return `${error}. Corregí las edades o elegí otra disciplina.`;
  if (error.includes("bloques")) return `${error}. Elegí entre 1 y 3 bloques.`;
  return error;
}

/** Carga una solicitud nueva o, con `base`, emite una nueva versión del presupuesto. */
export function NewProposalDialog({ base }: { base?: Proposal }) {
  const { data, profile, createProposal, createProposalVersion } = useVisibleData();
  const group = profile.role === "responsable";
  const navigate = useNavigate();
  const now = useNow();
  const [newGroup, setNewGroup] = useState(() => !base && data.groups.length === 0);
  const [form, setForm] = useState({
    groupId: base?.groupId ?? data.groups[0]?.id ?? "",
    name: "",
    kind: "Colegio" as Group["kind"],
    contactName: "",
    email: "",
    phone: "",
    ageRange: "",
    activity: base?.activity ?? ("Surf en grupo" as Activity),
    requestedDate: base?.requestedDate ?? addDays(toDateKey(now), 10),
    shift: base?.shift ?? ("Mañana" as Shift),
    participants: base?.participants ?? 20,
    blocks: base?.blocks ?? 1,
    minAge: base?.minAge ?? 12,
    maxAge: base?.maxAge ?? 15,
    extraLifeguards: base?.extraLifeguards ?? 0,
    snack: base?.snack ?? false,
    notes: base?.notes ?? "",
  });
  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));
  const request = { activity: form.activity, participants: Number(form.participants), blocks: Number(form.blocks), minAge: Number(form.minAge), maxAge: Number(form.maxAge) };
  const errors = validateRequest(request);
  const valid = errors.length === 0;
  const budget = valid ? calculateBudget({ ...request, extraLifeguards: Number(form.extraLifeguards), snack: form.snack }) : null;
  const crew = valid ? getCrewRequirements(request.participants, request.activity, { extraLifeguards: Number(form.extraLifeguards) }) : null;
  const schedule = valid ? getBlockSchedule(form.shift, request.blocks, form.activity) : [];

  async function submit() {
    const input: NewProposalInput = {
      ...(newGroup && !base
        ? { newGroup: { name: form.name, kind: form.kind, contactName: form.contactName, email: form.email, phone: form.phone, ageRange: form.ageRange || `${form.minAge} a ${form.maxAge} años` } }
        : { groupId: form.groupId }),
      ...request,
      requestedDate: form.requestedDate,
      shift: form.shift,
      extraLifeguards: Number(form.extraLifeguards),
      snack: form.snack,
      notes: form.notes,
    };
    const id = base ? await createProposalVersion(base.id, input) : await createProposal(input);
    await navigate({ to: "/propuestas/$id", params: { id } });
  }

  return (
    <FormDialog
      wide
      trigger={base ? <Button variant="outline" className="w-full rounded-xl"><CopyPlus className="size-4" /> Nueva versión</Button> : <Button className="rounded-xl"><Plus className="size-4" /> {group ? "Pedir una jornada" : "Nueva solicitud"}</Button>}
      title={base ? `Nueva versión · ${base.code}` : "Armá la propuesta para tu grupo"}
      description={base ? "La versión anterior queda reemplazada: solo se aprueba la última." : "Contanos quiénes vienen y qué quieren hacer. El presupuesto se calcula por integrante y por bloque."}
      submitLabel={base ? "Emitir nueva versión" : group ? "Enviar solicitud" : "Guardar solicitud"}
      success={base ? "Nueva versión presupuestada" : group ? "¡Listo! Recibimos tu solicitud y te armamos el presupuesto" : "Solicitud registrada"}
      disabled={!valid}
      onSubmit={submit}
    >
      {!base ? (
        <>
          <div className="grid grid-cols-2 rounded-xl bg-muted p-1">
            <button type="button" onClick={() => setNewGroup(false)} className={!newGroup ? "rounded-lg bg-card px-3 py-2 text-xs font-semibold shadow-soft" : "px-3 py-2 text-xs text-muted-foreground"}>{group ? "Mi grupo" : "Grupo existente"}</button>
            <button type="button" onClick={() => setNewGroup(true)} className={newGroup ? "rounded-lg bg-card px-3 py-2 text-xs font-semibold shadow-soft" : "px-3 py-2 text-xs text-muted-foreground"}>Nuevo grupo</button>
          </div>
          {!newGroup ? (
            <Field label="Grupo">
              <select required value={form.groupId} onChange={(event) => update("groupId", event.target.value)} className={fieldClass}>{data.groups.map((group) => <option key={group.id} value={group.id}>{group.name} · {group.kind}</option>)}</select>
            </Field>
          ) : (
            <div className="grid gap-4 rounded-2xl bg-muted/60 p-4 sm:grid-cols-2">
              <Field label="Nombre del grupo" className="sm:col-span-2"><Input required value={form.name} onChange={(event) => update("name", event.target.value)} /></Field>
              <Field label="Tipo de grupo">
                <select value={form.kind} onChange={(event) => update("kind", event.target.value as Group["kind"])} className={fieldClass}>{GROUP_KINDS.map((kind) => <option key={kind}>{kind}</option>)}</select>
              </Field>
              <Field label="Persona de contacto"><Input required value={form.contactName} onChange={(event) => update("contactName", event.target.value)} /></Field>
              <Field label="Teléfono"><Input required value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+54 9…" /></Field>
              <Field label="Email"><Input type="email" value={form.email} onChange={(event) => update("email", event.target.value)} /></Field>
            </div>
          )}
        </>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Disciplina" className="sm:col-span-2">
          <select value={form.activity} onChange={(event) => update("activity", event.target.value as Activity)} className={fieldClass}>{ACTIVITIES.map((activity) => <option key={activity} value={activity}>{activity} · {currency.format(ACTIVITY_RULES[activity].pricePerBlock)} por integrante y bloque</option>)}</select>
        </Field>
        <Field label="Fecha"><Input type="date" required min={toDateKey(now)} value={form.requestedDate} onChange={(event) => update("requestedDate", event.target.value)} /></Field>
        <Field label="Turno"><ShiftSelect value={form.shift} onChange={(shift) => update("shift", shift)} /></Field>
        <Field label="Integrantes"><Input type="number" min="1" max="200" required value={form.participants} onChange={(event) => update("participants", Number(event.target.value))} /></Field>
        <Field label="Bloques" hint="Hasta 3 por turno."><Input type="number" min="1" max="3" required value={form.blocks} onChange={(event) => update("blocks", Number(event.target.value))} /></Field>
        <Field label="Edad mínima"><Input type="number" min="3" max="99" required value={form.minAge} onChange={(event) => update("minAge", Number(event.target.value))} /></Field>
        <Field label="Edad máxima"><Input type="number" min="3" max="99" required value={form.maxAge} onChange={(event) => update("maxAge", Number(event.target.value))} /></Field>
        <Field label="Guardavidas extra" hint="Si el grupo los pide, por turno."><Input type="number" min="0" max="5" value={form.extraLifeguards} onChange={(event) => update("extraLifeguards", Number(event.target.value))} /></Field>
        <label className="flex items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={form.snack} onChange={(event) => update("snack", event.target.checked)} className="size-4 accent-primary" />Refrigerio para cada integrante</label>
      </div>
      <Field label="Notas del pedido"><Textarea value={form.notes} onChange={(event) => update("notes", event.target.value)} placeholder="Experiencia, necesidades especiales…" /></Field>
      {errors.length ? (
        <ul className="space-y-1 rounded-2xl bg-warning-soft p-4 text-xs font-medium">{errors.map((error) => <li key={error}>{withGuidance(error)}</li>)}</ul>
      ) : budget && crew ? (
        <div className="rounded-2xl bg-secondary p-4 text-secondary-foreground">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2"><Calculator className="size-5" /><div><p className="text-xs">{group ? "Presupuesto estimado" : "Presupuesto"}</p><p className="text-[10px] opacity-70">Seña del 40 %: {currency.format(budget.depositAmount)}</p></div></div>
            <p className="font-display text-3xl font-semibold">{currency.format(budget.total)}</p>
          </div>
          <p className="mt-3 border-t border-secondary-foreground/15 pt-3 text-[11px] opacity-80">
            {schedule.map((block) => `${block.start}–${block.end}`).join(" · ")} · {crew.instructors} {crew.instructors === 1 ? "profe" : "profes"} y {crew.lifeguards} guardavidas
          </p>
        </div>
      ) : null}
    </FormDialog>
  );
}
