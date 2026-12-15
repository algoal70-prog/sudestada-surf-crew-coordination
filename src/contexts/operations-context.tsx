import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createDemoData } from "@/data/demo";
import { allocateResources, calculateBudget } from "@/lib/business";
import { fetchOperations, snakeify } from "@/lib/supabase-repository";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/auth-context";
import type {
  Activity,
  DamageReport,
  GroupMember,
  Movement,
  OperationsData,
  Order,
  Proposal,
  ProposalStatus,
  Role,
  SeaStatus,
  Shift,
} from "@/types";

export interface NewProposalInput {
  groupId?: string;
  newGroup?: {
    name: string;
    kind: "Colegio" | "Empresa" | "Familias" | "Club";
    contactName: string;
    email: string;
    phone: string;
    ageRange: string;
  };
  activity: Activity;
  requestedDate: string;
  shift: Shift;
  participants: number;
  blocks: number;
  notes: string;
}

interface OperationsContextValue {
  data: OperationsData;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createProposal: (input: NewProposalInput) => Promise<string>;
  updateProposalStatus: (id: string, status: ProposalStatus) => Promise<void>;
  convertProposal: (id: string) => Promise<string>;
  allocateOrder: (id: string) => Promise<string[]>;
  updateSeaStatus: (id: string, seaStatus: SeaStatus, seaNotes: string) => Promise<void>;
  updateOrderStatus: (id: string, status: Order["status"]) => Promise<void>;
  addMovement: (input: Pick<Movement, "orderId" | "type" | "concept" | "amount" | "method" | "date" | "direction">) => Promise<void>;
  settleAssignment: (id: string) => Promise<void>;
  addMember: (input: Omit<GroupMember, "id">) => Promise<void>;
  reportDamage: (input: Pick<DamageReport, "itemId" | "orderId" | "description" | "estimatedCost">) => Promise<void>;
  updateDamageStatus: (id: string, status: DamageReport["status"]) => Promise<void>;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);
const cloneDemo = () => createDemoData();

export function OperationsProvider({ children }: { children: ReactNode }) {
  const { profile, isDemo, loading: authLoading } = useAuth();
  const [data, setData] = useState<OperationsData>(cloneDemo);
  const [loading, setLoading] = useState(!isDemo);
  const [error, setError] = useState<string | null>(null);
  const hydrated = useRef(false);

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
      const saved = window.localStorage.getItem("sudestada-demo-data-v2");
      if (saved) {
        try {
          setData(JSON.parse(saved) as OperationsData);
        } catch {
          window.localStorage.removeItem("sudestada-demo-data-v2");
        }
      }
      hydrated.current = true;
      setLoading(false);
      return;
    }
    if (!authLoading && profile.id) void refresh();
  }, [isDemo, authLoading, profile.id, refresh]);

  useEffect(() => {
    if (isDemo && hydrated.current) {
      window.localStorage.setItem("sudestada-demo-data-v2", JSON.stringify(data));
    }
  }, [data, isDemo]);

  function allow(roles: Role[]) {
    if (!roles.includes(profile.role)) throw new Error("Tu rol no permite esta acción");
  }

  const createProposal = useCallback(
    async (input: NewProposalInput) => {
      allow(["coordinacion"]);
      const id = crypto.randomUUID();
      const groupId = input.groupId ?? crypto.randomUUID();
      const budget = calculateBudget(input.participants, input.activity, input.blocks);
      const proposal: Proposal = {
        id,
        code: `PRE-${String(Date.now()).slice(-5)}`,
        groupId,
        activity: input.activity,
        requestedDate: input.requestedDate,
        shift: input.shift,
        participants: input.participants,
        blocks: input.blocks,
        ...budget,
        status: "cotizada",
        validUntil: input.requestedDate,
        notes: input.notes,
        createdAt: new Date().toISOString(),
      };
      if (isDemo) {
        setData((current) => ({
          ...current,
          groups: input.newGroup
            ? [
                ...current.groups,
                {
                  id: groupId,
                  ...input.newGroup,
                  responsibleId: profile.id,
                  notes: "Grupo cargado desde una nueva consulta.",
                },
              ]
            : current.groups,
          proposals: [proposal, ...current.proposals],
        }));
        return id;
      }
      if (input.newGroup && supabase) {
        const { error: groupError } = await supabase.from("groups").insert(
          snakeify({
            id: groupId,
            ...input.newGroup,
            responsibleId: profile.id,
            notes: "Grupo cargado desde una nueva consulta.",
          }),
        );
        if (groupError) throw groupError;
      }
      if (!supabase) throw new Error("Supabase no está configurado");
      const { error: proposalError } = await supabase.from("proposals").insert(snakeify(proposal as unknown as Record<string, unknown>));
      if (proposalError) throw proposalError;
      await refresh();
      return id;
    },
    [isDemo, profile, refresh],
  );

  const updateProposalStatus = useCallback(
    async (id: string, status: ProposalStatus) => {
      allow(["coordinacion"]);
      if (isDemo) {
        setData((current) => ({
          ...current,
          proposals: current.proposals.map((item) => (item.id === id ? { ...item, status } : item)),
        }));
      } else {
        const { error: updateError } = await supabase!.from("proposals").update({ status }).eq("id", id);
        if (updateError) throw updateError;
        await refresh();
      }
    },
    [isDemo, profile, refresh],
  );

  const convertProposal = useCallback(
    async (id: string) => {
      allow(["coordinacion"]);
      const proposal = data.proposals.find((item) => item.id === id);
      if (!proposal) throw new Error("No se encontró la propuesta");
      if (proposal.status === "convertida") {
        const existing = data.orders.find((item) => item.proposalId === id);
        if (existing) return existing.id;
      }
      if (!isDemo) {
        const { data: orderId, error: convertError } = await supabase!.rpc("convert_proposal", {
          p_proposal_id: id,
        });
        if (convertError) throw convertError;
        await refresh();
        return orderId as string;
      }
      const orderId = crypto.randomUUID();
      const order: Order = {
        id: orderId,
        code: `JOR-${new Date().getFullYear()}-${String(data.orders.length + 45).padStart(3, "0")}`,
        proposalId: proposal.id,
        groupId: proposal.groupId,
        activity: proposal.activity,
        date: proposal.requestedDate,
        shift: proposal.shift,
        startTime: proposal.shift === "Mañana" ? "09:00" : "16:00",
        endTime: proposal.shift === "Mañana" ? "11:30" : "18:30",
        participants: proposal.participants,
        blocks: proposal.blocks,
        status: "borrador",
        seaStatus: "pendiente",
        seaNotes: "Coordinación todavía no evaluó el mar.",
        meetingPoint: "Puesto Sudestada · Playa Grande",
        total: proposal.total,
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        orders: [order, ...current.orders],
        proposals: current.proposals.map((item) =>
          item.id === id ? { ...item, status: "convertida" } : item,
        ),
      }));
      return orderId;
    },
    [data, isDemo, profile, refresh],
  );

  const allocateOrder = useCallback(
    async (id: string) => {
      allow(["coordinacion"]);
      const order = data.orders.find((item) => item.id === id);
      if (!order) throw new Error("No se encontró la orden");
      if (!isDemo) {
        const { data: result, error: allocationError } = await supabase!.rpc("assign_order_resources", {
          p_order_id: id,
        });
        if (allocationError) throw allocationError;
        await refresh();
        return ((result as { shortages?: string[] } | null)?.shortages ?? []) as string[];
      }
      const result = allocateResources(order, data);
      setData((current) => ({
        ...current,
        reservations: [...current.reservations, ...result.reservations],
        assignments: [...current.assignments, ...result.assignments],
      }));
      return result.shortages;
    },
    [data, isDemo, profile, refresh],
  );

  const updateSeaStatus = useCallback(
    async (id: string, seaStatus: SeaStatus, seaNotes: string) => {
      allow(["coordinacion"]);
      if (isDemo) {
        setData((current) => ({
          ...current,
          orders: current.orders.map((item) =>
            item.id === id ? { ...item, seaStatus, seaNotes } : item,
          ),
        }));
      } else {
        const { error: updateError } = await supabase!
          .from("work_orders")
          .update(snakeify({ seaStatus, seaNotes }))
          .eq("id", id);
        if (updateError) throw updateError;
        await refresh();
      }
    },
    [isDemo, profile, refresh],
  );

  const updateOrderStatus = useCallback(
    async (id: string, status: Order["status"]) => {
      allow(["coordinacion"]);
      if (isDemo) {
        setData((current) => ({
          ...current,
          orders: current.orders.map((item) => (item.id === id ? { ...item, status } : item)),
        }));
      } else {
        const { error: updateError } = await supabase!.from("work_orders").update({ status }).eq("id", id);
        if (updateError) throw updateError;
        await refresh();
      }
    },
    [isDemo, profile, refresh],
  );

  const addMovement = useCallback(
    async (input: Pick<Movement, "orderId" | "type" | "concept" | "amount" | "method" | "date" | "direction">) => {
      allow(["coordinacion"]);
      const movement: Movement = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      if (isDemo) {
        setData((current) => ({ ...current, movements: [movement, ...current.movements] }));
      } else {
        const { error: insertError } = await supabase!.from("movements").insert(snakeify(movement as unknown as Record<string, unknown>));
        if (insertError) throw insertError;
        await refresh();
      }
    },
    [isDemo, profile, refresh],
  );

  const settleAssignment = useCallback(
    async (id: string) => {
      allow(["coordinacion"]);
      if (!isDemo) {
        const { error: settleError } = await supabase!.rpc("settle_crew_assignment", { p_assignment_id: id });
        if (settleError) throw settleError;
        await refresh();
        return;
      }
      const assignment = data.assignments.find((item) => item.id === id);
      if (!assignment || assignment.settled) return;
      const member = data.crew.find((item) => item.id === assignment.crewMemberId);
      const movement: Movement = {
        id: crypto.randomUUID(),
        orderId: assignment.orderId,
        type: "liquidacion",
        concept: `Liquidación ${member?.fullName ?? "cuadrilla"}`,
        amount: assignment.amount,
        direction: "salida",
        method: "Interno",
        recipientId: member?.profileId ?? null,
        date: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        assignments: current.assignments.map((item) => (item.id === id ? { ...item, settled: true } : item)),
        movements: [movement, ...current.movements],
      }));
    },
    [data, isDemo, profile, refresh],
  );

  const addMember = useCallback(
    async (input: Omit<GroupMember, "id">) => {
      allow(["coordinacion", "responsable"]);
      const member = { ...input, id: crypto.randomUUID() };
      if (isDemo) {
        setData((current) => ({ ...current, members: [...current.members, member] }));
      } else {
        const { error: insertError } = await supabase!.from("order_members").insert(snakeify(member as unknown as Record<string, unknown>));
        if (insertError) throw insertError;
        await refresh();
      }
    },
    [isDemo, profile, refresh],
  );

  const reportDamage = useCallback(
    async (input: Pick<DamageReport, "itemId" | "orderId" | "description" | "estimatedCost">) => {
      allow(["coordinacion", "equipo"]);
      if (!isDemo) {
        const { error: damageError } = await supabase!.rpc("report_damage", {
          p_item_id: input.itemId,
          p_order_id: input.orderId,
          p_description: input.description,
          p_estimated_cost: input.estimatedCost,
        });
        if (damageError) throw damageError;
        await refresh();
        return;
      }
      const report: DamageReport = {
        ...input,
        id: crypto.randomUUID(),
        status: "abierto",
        reportedAt: new Date().toISOString(),
      };
      setData((current) => ({
        ...current,
        damages: [report, ...current.damages],
        inventory: current.inventory.map((item) =>
          item.id === input.itemId ? { ...item, status: "dañado" } : item,
        ),
      }));
    },
    [isDemo, profile, refresh],
  );

  const updateDamageStatus = useCallback(
    async (id: string, status: DamageReport["status"]) => {
      allow(["coordinacion", "equipo"]);
      if (isDemo) {
        setData((current) => {
          const report = current.damages.find((item) => item.id === id);
          return {
            ...current,
            damages: current.damages.map((item) => (item.id === id ? { ...item, status } : item)),
            inventory: current.inventory.map((item) =>
              item.id === report?.itemId && status === "resuelto" ? { ...item, status: "disponible" } : item,
            ),
          };
        });
      } else {
        const { error: updateError } = await supabase!.from("damage_reports").update({ status }).eq("id", id);
        if (updateError) throw updateError;
        if (status === "resuelto") {
          const report = data.damages.find((item) => item.id === id);
          if (report) await supabase!.from("inventory_items").update({ status: "disponible" }).eq("id", report.itemId);
        }
        await refresh();
      }
    },
    [data.damages, isDemo, profile, refresh],
  );

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      refresh,
      createProposal,
      updateProposalStatus,
      convertProposal,
      allocateOrder,
      updateSeaStatus,
      updateOrderStatus,
      addMovement,
      settleAssignment,
      addMember,
      reportDamage,
      updateDamageStatus,
    }),
    [
      data,
      loading,
      error,
      refresh,
      createProposal,
      updateProposalStatus,
      convertProposal,
      allocateOrder,
      updateSeaStatus,
      updateOrderStatus,
      addMovement,
      settleAssignment,
      addMember,
      reportDamage,
      updateDamageStatus,
    ],
  );

  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) throw new Error("useOperations debe usarse dentro de OperationsProvider");
  return context;
}
