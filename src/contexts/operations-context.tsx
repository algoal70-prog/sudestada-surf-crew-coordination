import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createDemoData, demoCrewProfileIds } from "@/data/demo";
import * as rules from "@/lib/business";
import { fetchOperations, snakeify } from "@/lib/supabase-repository";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import type {
  DamageReport,
  Group,
  Movement,
  OperationsData,
  PaymentMethod,
  Role,
  SeaReport,
  Shift,
} from "@/types";

export interface NewProposalInput extends Omit<rules.ProposalInput, "groupId"> {
  groupId?: string;
  newGroup?: Pick<Group, "name" | "kind" | "contactName" | "email" | "phone" | "ageRange">;
}

interface OperationsContextValue {
  data: OperationsData;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createProposal: (input: NewProposalInput) => Promise<string>;
  createProposalVersion: (proposalId: string, input: NewProposalInput) => Promise<string>;
  sendBudget: (id: string) => Promise<void>;
  requestChanges: (id: string, note: string) => Promise<void>;
  approveProposal: (id: string) => Promise<void>;
  registerDeposit: (proposalId: string, method: PaymentMethod) => Promise<string>;
  createIndividualClass: (input: rules.IndividualClassInput) => Promise<string>;
  refreshOrder: (id: string) => Promise<string[]>;
  setSeaReport: (input: Pick<SeaReport, "date" | "shift" | "status" | "notes">) => Promise<void>;
  rescheduleOrder: (id: string, date: string, shift: Shift) => Promise<void>;
  refundAlertOrder: (id: string) => Promise<void>;
  cancelOrder: (id: string) => Promise<void>;
  addMember: (input: rules.MemberInput) => Promise<void>;
  updateMemberSize: (memberId: string, wetsuitSize: string) => Promise<void>;
  setAttendance: (memberId: string, present: boolean) => Promise<void>;
  saveCrewHours: (assignmentId: string, hours: number) => Promise<void>;
  confirmReturn: (orderId: string) => Promise<void>;
  closeOrder: (id: string) => Promise<void>;
  addMovement: (input: Pick<Movement, "orderId" | "type" | "concept" | "amount" | "method" | "direction"> & { date: string }) => Promise<void>;
  reportDamage: (input: Pick<DamageReport, "itemId" | "orderId" | "description" | "repairCost">) => Promise<void>;
  repairDamage: (id: string) => Promise<void>;
  retireItem: (id: string) => Promise<void>;
  setItemDrying: (id: string, drying: boolean) => Promise<void>;
  proposeChange: (input: rules.ChangeInput) => Promise<void>;
  reviewChange: (id: string, approve: boolean, note: string, expectedRevision?: number) => Promise<void>;
  issueSettlement: (crewMemberId: string, period: string) => Promise<void>;
  paySettlement: (id: string, method: PaymentMethod) => Promise<void>;
  addSettlementAdjustment: (settlementId: string, amount: number, reason: string) => Promise<void>;
}

const STORAGE_KEY = "sudestada-demo-data-v4";

/** Nombre visible y evento de dominio de cada comando. */
export const COMMANDS: Record<string, { label: string; event: string }> = {
  create_proposal: { label: "Registrar solicitud o nueva versión", event: "SolicitudRegistrada" },
  send_budget: { label: "Enviar presupuesto", event: "PresupuestoEnviado" },
  request_changes: { label: "Pedir cambios", event: "CambiosPedidos" },
  approve_proposal: { label: "Aprobar presupuesto", event: "PresupuestoAprobado" },
  register_deposit: { label: "Registrar seña y confirmar", event: "SeñaRegistrada" },
  create_individual_class: { label: "Cargar clase individual", event: "ClaseIndividualConfirmada" },
  refresh_order: { label: "Volver a reservar recursos", event: "RecursosReservados" },
  set_sea_report: { label: "Marcar estado del mar", event: "MarMarcado" },
  reschedule_order: { label: "Reprogramar o mover turno", event: "OrdenReprogramada" },
  refund_alert_order: { label: "Devolver por falta de acuerdo", event: "OrdenReembolsada" },
  cancel_order: { label: "Cancelar orden", event: "OrdenCancelada" },
  add_order_member: { label: "Agregar integrante", event: "IntegranteAgregado" },
  update_member_size: { label: "Cambiar talle", event: "TalleCambiado" },
  set_attendance: { label: "Marcar presente", event: "PresenteMarcado" },
  save_crew_hours: { label: "Cargar horas reales", event: "HorasCargadas" },
  confirm_return: { label: "Controlar devolución", event: "DevoluciónControlada" },
  close_order: { label: "Cerrar jornada", event: "JornadaCerrada" },
  add_movement: { label: "Registrar movimiento", event: "MovimientoRegistrado" },
  report_damage: { label: "Informar daño", event: "DañoInformado" },
  repair_damage: { label: "Marcar reparado", event: "EquipoReparado" },
  set_item_drying: { label: "Cambiar estado de secado", event: "SecadoActualizado" },
  retire_item: { label: "Dar de baja equipo", event: "EquipoDadoDeBaja" },
  issue_settlement: { label: "Emitir liquidación", event: "LiquidaciónEmitida" },
  pay_settlement: { label: "Pagar liquidación", event: "LiquidaciónPagada" },
  add_settlement_adjustment: { label: "Cargar ajuste de liquidación", event: "AjusteCargado" },
  propose_change: { label: "Proponer cambio", event: "CambioPropuesto" },
  review_change: { label: "Revisar cambio propuesto", event: "CambioRevisado" },
};
const OperationsContext = createContext<OperationsContextValue | null>(null);

export function OperationsProvider({ children }: { children: ReactNode }) {
  const { profile, isDemo, loading: authLoading } = useAuth();
  const [data, setData] = useState<OperationsData>(() => createDemoData());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Estado, no ref: así nunca se guarda antes de haber leído lo que ya estaba guardado.
  const [hydrated, setHydrated] = useState(false);
  const latest = useRef(data);
  latest.current = data;

  const refresh = useCallback(async () => {
    if (isDemo) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchOperations(profile));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudieron cargar los datos");
    } finally {
      setLoading(false);
    }
  }, [isDemo, profile]);

  useEffect(() => {
    if (isDemo) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as OperationsData;
          // Completa accesos de la demo existente sin reejecutar la semilla ni cambiar las reservas.
          setData({ ...parsed, crew: parsed.crew.map((member) => {
            const index = Number(member.id.replace("c", "")) - 1;
            return { ...member, profileId: demoCrewProfileIds[index] ?? member.profileId };
          }) });
        } catch {
          window.localStorage.removeItem(STORAGE_KEY);
        }
      }
      setHydrated(true);
      setLoading(false);
      return;
    }
    if (!authLoading && profile.id) void refresh();
  }, [isDemo, authLoading, profile.id, refresh]);

  useEffect(() => {
    if (isDemo && hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data, isDemo, hydrated]);

  const value = useMemo<OperationsContextValue>(() => {
    /**
     * Cada acción tiene dos caminos con la misma regla: en demo aplica la función de business.ts,
     * con Supabase llama al procedimiento equivalente de database/schema.sql.
     */
    async function run<T>(
      roles: Role[],
      demo: (current: OperationsData, now: Date) => { data: OperationsData; result: T },
      procedure: string,
      params: Record<string, unknown>,
    ): Promise<T> {
      const actor = { id: profile.id, name: profile.fullName };
      const event = COMMANDS[procedure]?.event ?? procedure;
      const command = {
        id: crypto.randomUUID(),
        type: procedure,
        label: COMMANDS[procedure]?.label ?? procedure,
        targetId: (Object.values(params).find((item) => typeof item === "string" && item.length === 36) as string | undefined) ?? null,
        event,
        payload: params,
      };
      if (isDemo) {
        const now = new Date();
        try {
          if (!roles.includes(profile.role)) throw new Error("Tu rol no permite esta acción");
          const outcome = rules.executeCommand(latest.current, command, actor, now, (current) => demo(current, now));
          latest.current = outcome.data;
          setData(latest.current);
          return outcome.result;
        } catch (cause) {
          // Un comando rechazado queda en la bitácora sin revisión ni evento, y no cambia nada más.
          const reason = cause instanceof Error ? cause.message : "Rechazado";
          latest.current = rules.recordCommand(latest.current, { ...command, payload: rules.commandPayload(params), result: null }, actor, { reason }, now);
          setData(latest.current);
          throw cause;
        }
      }
      if (!supabase) throw new Error("Supabase no está configurado");
      // La operación, su resultado y el comando se confirman en la misma transacción.
      const { data: result, error: rpcError } = await supabase.rpc("execute_command", {
        p_id: command.id, p_type: command.type, p_params: params, p_label: command.label, p_target_id: command.targetId,
      });
      if (rpcError) {
        // Si el id ya existía con otros datos, este registro también queda en conflicto: no hay escrituras.
        await supabase.rpc("log_command", {
          p_id: command.id, p_type: command.type, p_label: command.label, p_target_id: command.targetId,
          p_event: null, p_reason: rpcError.message, p_payload: params, p_result: null,
        });
      }
      await refresh();
      if (rpcError) throw new Error(rpcError.message);
      return result as T;
    }
    const actor = { id: profile.id, name: profile.fullName };
    const plain = (next: OperationsData) => ({ data: next, result: undefined });

    async function resolveGroup(input: NewProposalInput) {
      if (!input.newGroup) {
        if (!input.groupId) throw new Error("Elegí un grupo");
        return input.groupId;
      }
      const group: Group = { id: crypto.randomUUID(), ...input.newGroup, responsibleId: profile.id, notes: "Grupo cargado desde una nueva consulta." };
      if (isDemo) {
        latest.current = { ...latest.current, groups: [...latest.current.groups, group] };
        setData(latest.current);
      } else {
        const { error: groupError } = await supabase!.from("groups").insert(snakeify(group as unknown as Record<string, unknown>));
        if (groupError) throw new Error(groupError.message);
      }
      return group.id;
    }
    const proposalParams = (input: rules.ProposalInput, previousId: string | null) => ({
      p_group_id: input.groupId,
      p_activity: input.activity,
      p_date: input.requestedDate,
      p_shift: input.shift,
      p_participants: input.participants,
      p_blocks: input.blocks,
      p_min_age: input.minAge,
      p_max_age: input.maxAge,
      p_extra_lifeguards: input.extraLifeguards ?? 0,
      p_snack: Boolean(input.snack),
      p_notes: input.notes,
      p_previous_id: previousId,
    });

    return {
      data,
      loading,
      error,
      refresh,
      async createProposal(input) {
        const existing = input.newGroup ? { responsibleId: profile.id } : latest.current.groups.find((item) => item.id === input.groupId);
        const blocker = rules.getRequestBlocker(profile, existing);
        if (blocker) throw new Error(blocker);
        const full = { ...input, groupId: await resolveGroup(input) };
        return run(["coordinacion", "responsable"], (current, now) => {
          const created = rules.createProposal(current, full, now);
          return { data: created.data, result: created.proposalId };
        }, "create_proposal", proposalParams(full, null));
      },
      createProposalVersion(proposalId, input) {
        const full = { ...input, groupId: input.groupId ?? "" };
        return run(["coordinacion"], (current, now) => {
          const created = rules.createProposalVersion(current, proposalId, full, now);
          return { data: created.data, result: created.proposalId };
        }, "create_proposal", proposalParams(full, proposalId));
      },
      sendBudget: (id) =>
        run(["coordinacion"], (current, now) => plain(rules.sendBudget(current, id, now)), "send_budget", { p_proposal_id: id }),
      requestChanges: (id, note) =>
        run(["coordinacion", "responsable"], (current, now) => plain(rules.requestChanges(current, id, note, now)), "request_changes", { p_proposal_id: id, p_note: note }),
      approveProposal: (id) =>
        run(["coordinacion", "responsable"], (current, now) => plain(rules.approveProposal(current, id, now)), "approve_proposal", { p_proposal_id: id }),
      registerDeposit: (proposalId, method) =>
        run(["coordinacion"], (current, now) => {
          const result = rules.registerDeposit(current, proposalId, { method }, now);
          return { data: result.data, result: result.orderId };
        }, "register_deposit", { p_proposal_id: proposalId, p_method: method }),
      createIndividualClass: (input) =>
        run(["coordinacion"], (current, now) => {
          const result = rules.createIndividualClass(current, input, now);
          return { data: result.data, result: result.orderId };
        }, "create_individual_class", {
          p_student_name: input.studentName, p_activity: input.activity, p_date: input.date, p_shift: input.shift,
          p_age: input.age, p_weight_kg: input.weightKg, p_wetsuit_size: input.wetsuitSize,
        }),
      refreshOrder: (id) =>
        run(["coordinacion"], (current, now) => {
          const next = rules.refreshOrder(current, id, now);
          const order = next.orders.find((item) => item.id === id);
          return { data: next, result: order ? rules.getOrderShortages(order, next) : [] };
        }, "refresh_order", { p_order_id: id }).then((result) => result ?? []),
      setSeaReport: (input) =>
        run(["coordinacion"], (current, now) => plain(rules.setSeaReport(current, input, now)), "set_sea_report", {
          p_date: input.date, p_shift: input.shift, p_status: input.status, p_notes: input.notes,
        }),
      rescheduleOrder: (id, date, shift) =>
        run(["coordinacion"], (current, now) => plain(rules.rescheduleOrder(current, id, date, shift, now)), "reschedule_order", { p_order_id: id, p_date: date, p_shift: shift }),
      refundAlertOrder: (id) =>
        run(["coordinacion"], (current, now) => plain(rules.refundAlertOrder(current, id, now)), "refund_alert_order", { p_order_id: id }),
      cancelOrder: (id) =>
        run(["coordinacion"], (current, now) => plain(rules.cancelOrder(current, id, now)), "cancel_order", { p_order_id: id }),
      addMember: (input) =>
        run(["coordinacion", "responsable"], (current, now) => plain(rules.addMember(current, input, now)), "add_order_member", {
          p_order_id: input.orderId ?? null, p_proposal_id: input.proposalId ?? null, p_full_name: input.fullName, p_age: input.age, p_weight_kg: input.weightKg,
          p_wetsuit_size: input.wetsuitSize, p_experience: input.experience, p_medical_notes: input.medicalNotes,
        }),
      updateMemberSize: (memberId, wetsuitSize) =>
        run(["coordinacion"], (current, now) => plain(rules.updateMemberSize(current, memberId, wetsuitSize, now)), "update_member_size", { p_member_id: memberId, p_wetsuit_size: wetsuitSize }),
      setAttendance: (memberId, present) =>
        run(["coordinacion", "profe"], (current) => plain(rules.setAttendance(current, memberId, present)), "set_attendance", { p_member_id: memberId, p_present: present }),
      saveCrewHours: (assignmentId, hours) =>
        run(["coordinacion", "profe"], (current) => {
          const assignment = current.assignments.find((item) => item.id === assignmentId);
          const own = current.crew.find((item) => item.id === assignment?.crewMemberId)?.profileId === profile.id;
          if (profile.role === "profe" && !own) throw new Error("Cada profe carga sus propias horas");
          return plain(rules.saveCrewHours(current, assignmentId, hours));
        }, "save_crew_hours", { p_assignment_id: assignmentId, p_hours: hours }),
      confirmReturn: (orderId) =>
        run(["coordinacion", "equipo"], (current) => plain(rules.confirmReturn(current, orderId)), "confirm_return", { p_order_id: orderId }),
      closeOrder: (id) =>
        run(["coordinacion"], (current, now) => plain(rules.closeOrder(current, id, now)), "close_order", { p_order_id: id }),
      addMovement: (input) =>
        run(["coordinacion"], (current, now) => plain(rules.addManualMovement(current, input, now)), "add_movement", {
          p_order_id: input.orderId, p_type: input.type, p_concept: input.concept, p_amount: input.amount,
          p_method: input.method, p_direction: input.direction, p_date: input.date,
        }),
      reportDamage: (input) =>
        run(["coordinacion", "equipo"], (current, now) => plain(rules.reportDamage(current, input, now)), "report_damage", {
          p_item_id: input.itemId, p_order_id: input.orderId, p_description: input.description, p_repair_cost: input.repairCost,
        }),
      repairDamage: (id) =>
        run(["coordinacion", "equipo"], (current, now) => plain(rules.repairDamage(current, id, now)), "repair_damage", { p_damage_id: id }),
      setItemDrying: (id, drying) =>
        run(["coordinacion", "equipo"], (current, now) => plain(rules.setItemDrying(current, id, drying, now)), "set_item_drying", { p_item_id: id, p_drying: drying }),
      retireItem: (id) =>
        run(["coordinacion", "equipo"], (current, now) => plain(rules.retireItem(current, id, now)), "retire_item", { p_item_id: id }),
      proposeChange: (input) =>
        run(["coordinacion", "responsable", "equipo"], (current, now) => plain(rules.proposeChange(current, input, actor, now)), "propose_change", {
          p_order_id: input.orderId, p_kind: input.kind, p_reason: input.reason,
          p_member_id: input.kind === "cambiar_talle" ? input.memberId : null,
          p_wetsuit_size: input.kind === "cambiar_talle" ? input.wetsuitSize : null,
          p_date: input.kind === "mover_turno" ? input.date : null,
          p_shift: input.kind === "mover_turno" ? input.shift : null,
        }),
      reviewChange: (id, approve, note, expectedRevision) =>
        run(["coordinacion"], (current, now) => plain(rules.reviewChange(current, id, approve, note, actor, now, expectedRevision)), "review_change", { p_change_id: id, p_approve: approve, p_note: note, p_expected_revision: expectedRevision ?? 1 }),
      issueSettlement: (crewMemberId, period) =>
        run(["coordinacion"], (current, now) => plain(rules.issueSettlement(current, crewMemberId, period, now)), "issue_settlement", { p_crew_member_id: crewMemberId, p_period: period }),
      paySettlement: (id, method) =>
        run(["coordinacion"], (current, now) => plain(rules.paySettlement(current, id, method, now)), "pay_settlement", { p_settlement_id: id, p_method: method }),
      addSettlementAdjustment: (settlementId, amount, reason) =>
        run(["coordinacion"], (current, now) => plain(rules.addSettlementAdjustment(current, settlementId, amount, reason, now)), "add_settlement_adjustment", {
          p_settlement_id: settlementId, p_amount: amount, p_reason: reason,
        }),
    };
  }, [data, loading, error, refresh, isDemo, profile]);

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) throw new Error("useOperations debe usarse dentro de OperationsProvider");
  return context;
}
