import type {
  Activity,
  Actor,
  ChangeProposal,
  Command,
  AllocationResult,
  CrewAssignment,
  CrewMember,
  DamageReport,
  Group,
  EquipmentReservation,
  GroupMember,
  InventoryItem,
  ItemCategory,
  ItemDisplayStatus,
  Movement,
  OperationsData,
  Order,
  OrderDisplayStatus,
  OrderKind,
  PaymentMethod,
  Proposal,
  ProposalStatus,
  Role,
  SeaReport,
  SeaStatus,
  Settlement,
  SettlementAdjustment,
  SettlementDraft,
  SettlementLine,
  Shift,
} from "@/types";

// ───────────────────────── Parámetros (los marcados "de prueba" pueden cambiar) ─────────────────────────
export const SHIFT_HOURS: Record<Shift, { start: number; end: number }> = {
  Mañana: { start: 9, end: 12 },
  Mediodía: { start: 12, end: 15 },
  Tarde: { start: 15, end: 19 },
};
export const BLOCK_MINUTES = 50;
export const CHANGE_MINUTES = 10;
export const MAX_BLOCKS = 3;
export const BUDGET_VALID_DAYS = 7;
export const DEPOSIT_RATE = 0.4;
export const DEPOSIT_WINDOW_HOURS = 72;
export const SHORTAGE_RESOLVE_HOURS = 48;
export const ALERT_AGREEMENT_DAYS = 15;
export const EXTRA_LIFEGUARD_PRICE = 60000;
export const SNACK_PRICE = 6500;
export const INDIVIDUAL_PRICE = 45000;
export const INDIVIDUAL_MIN_AGE = 4;
export const INDIVIDUAL_ACTIVITIES: Activity[] = ["Surf en grupo", "SUP"];
export const HOURLY_RATE = { profe: 18000, guardavida: 20000 } as const;
export const WEAR_COST = { board: 1500, wetsuit: 1000 } as const;
export const MEETING_POINT = "Puesto Sudestada · Playa Grande";

interface ActivityRule {
  ratio: number;
  pricePerBlock: number;
  minParticipants: number;
  minAge: number | null;
  maxAge: number | null;
  board: "Tabla" | "SUP" | null;
  buoy: boolean;
  blockMinutes: number;
}

export const ACTIVITY_RULES: Record<Activity, ActivityRule> = {
  "Surf en grupo": { ratio: 6, pricePerBlock: 22000, minParticipants: 8, minAge: null, maxAge: null, board: "Tabla", buoy: false, blockMinutes: 50 },
  "Surf en familia": { ratio: 4, pricePerBlock: 26000, minParticipants: 4, minAge: 6, maxAge: null, board: "Tabla", buoy: false, blockMinutes: 50 },
  "Peque Surf": { ratio: 2, pricePerBlock: 24000, minParticipants: 1, minAge: 4, maxAge: 7, board: "Tabla", buoy: false, blockMinutes: 40 },
  SUP: { ratio: 4, pricePerBlock: 25000, minParticipants: 4, minAge: 12, maxAge: null, board: "SUP", buoy: false, blockMinutes: 50 },
  "Aguas abiertas": { ratio: 3, pricePerBlock: 28000, minParticipants: 4, minAge: 12, maxAge: null, board: null, buoy: true, blockMinutes: 50 },
};

const SURF_BOARDS = [
  { maxKg: 30, size: "6 pies" },
  { maxKg: 55, size: "7 pies" },
  { maxKg: 80, size: "8 pies" },
  { maxKg: Number.POSITIVE_INFINITY, size: "9 pies" },
];
const SUP_BOARDS = [
  { maxKg: 75, size: `10'6"` },
  { maxKg: Number.POSITIVE_INFINITY, size: `11'6"` },
];

// ───────────────────────── Tiempo ─────────────────────────
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const pad = (value: number) => String(value).padStart(2, "0");
const uid = () => crypto.randomUUID();

/** Fecha de calendario en Argentina (UTC−3) para un instante. */
export function toDateKey(now: Date) {
  return new Date(now.getTime() - 3 * HOUR).toISOString().slice(0, 10);
}
export function addDays(dateKey: string, days: number) {
  return new Date(new Date(`${dateKey}T12:00:00Z`).getTime() + days * DAY).toISOString().slice(0, 10);
}
export function shiftStartDate(date: string, shift: Shift) {
  return new Date(`${date}T${pad(SHIFT_HOURS[shift].start)}:00:00-03:00`);
}

export function getBlockSchedule(shift: Shift, blocks: number, activity: Activity = "Surf en grupo") {
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > MAX_BLOCKS) {
    throw new Error(`Un turno admite hasta ${MAX_BLOCKS} bloques por orden`);
  }
  return Array.from({ length: blocks }, (_, index) => {
    const start = SHIFT_HOURS[shift].start * 60 + index * (BLOCK_MINUTES + CHANGE_MINUTES);
    const end = start + ACTIVITY_RULES[activity].blockMinutes;
    return {
      start: `${pad(Math.floor(start / 60))}:${pad(start % 60)}`,
      end: `${pad(Math.floor(end / 60))}:${pad(end % 60)}`,
    };
  });
}

export function getOrderTimes(shift: Shift, blocks: number, activity: Activity = "Surf en grupo") {
  const schedule = getBlockSchedule(shift, blocks, activity);
  return { startTime: schedule[0]?.start ?? "09:00", endTime: schedule[schedule.length - 1]?.end ?? "09:50" };
}

// ───────────────────────── Mínimos y edades ─────────────────────────
export interface RequestInput {
  activity: Activity;
  participants: number;
  blocks: number;
  minAge: number;
  maxAge: number;
  kind?: OrderKind;
}

export function validateRequest(input: RequestInput): string[] {
  const rule = ACTIVITY_RULES[input.activity];
  const errors: string[] = [];
  if (!Number.isInteger(input.participants) || input.participants < 1) {
    errors.push("La cantidad de integrantes debe ser un entero positivo");
  } else if (input.kind !== "individual" && input.participants < rule.minParticipants) {
    errors.push(`${input.activity} se arma desde ${rule.minParticipants} integrantes`);
  }
  if (!Number.isInteger(input.blocks) || input.blocks < 1 || input.blocks > MAX_BLOCKS) {
    errors.push(`Un turno admite hasta ${MAX_BLOCKS} bloques por orden`);
  }
  if (input.minAge > input.maxAge) errors.push("La edad mínima no puede superar a la máxima");
  if (input.kind === "individual") {
    if (!INDIVIDUAL_ACTIVITIES.includes(input.activity)) errors.push("Las clases individuales son de surf o de SUP");
    if (input.blocks !== 1) errors.push("La clase individual dura un bloque de 50 minutos");
    if (input.minAge < INDIVIDUAL_MIN_AGE) errors.push(`Las clases individuales son desde los ${INDIVIDUAL_MIN_AGE} años`);
    return errors;
  }
  if (rule.minAge !== null && input.minAge < rule.minAge) {
    errors.push(`${input.activity} tiene edad mínima de ${rule.minAge} años`);
  }
  if (rule.maxAge !== null && input.maxAge > rule.maxAge) {
    errors.push(`${input.activity} es de ${rule.minAge} a ${rule.maxAge} años`);
  }
  return errors;
}

export function checkMemberAge(activity: Activity, age: number): string | null {
  const rule = ACTIVITY_RULES[activity];
  if (rule.minAge !== null && age < rule.minAge) return `${activity} tiene edad mínima de ${rule.minAge} años`;
  if (rule.maxAge !== null && age > rule.maxAge) return `${activity} es de ${rule.minAge} a ${rule.maxAge} años`;
  return null;
}

export function boardSizeForWeight(activity: Activity, weightKg: number): string | null {
  const board = ACTIVITY_RULES[activity].board;
  if (!board) return null;
  const table = board === "SUP" ? SUP_BOARDS : SURF_BOARDS;
  return table.find((row) => weightKg <= row.maxKg)?.size ?? null;
}

// ───────────────────────── Cuadrilla y presupuesto ─────────────────────────
export function getCrewRequirements(
  participants: number,
  activity: Activity,
  options: { extraLifeguards?: number; kind?: OrderKind } = {},
) {
  if (!Number.isInteger(participants) || participants < 1) {
    throw new Error("La cantidad de integrantes debe ser un entero positivo");
  }
  if (options.kind === "individual") return { instructors: 1, lifeguards: 0 };
  return {
    instructors: Math.ceil(participants / ACTIVITY_RULES[activity].ratio),
    lifeguards: Math.max(1, Math.ceil(participants / 20)) + (options.extraLifeguards ?? 0),
  };
}

export interface BudgetInput {
  activity: Activity;
  participants: number;
  blocks: number;
  extraLifeguards?: number;
  snack?: boolean;
  kind?: OrderKind;
}

export function getWearCost(activity: Activity, units: number) {
  return units * ((ACTIVITY_RULES[activity].board ? WEAR_COST.board : 0) + WEAR_COST.wetsuit);
}

export function calculateBudget(input: BudgetInput) {
  const extraLifeguards = input.extraLifeguards ?? 0;
  const unitPrice = input.kind === "individual" ? INDIVIDUAL_PRICE : ACTIVITY_RULES[input.activity].pricePerBlock;
  const baseTotal = input.participants * input.blocks * unitPrice;
  const lifeguardExtraTotal = extraLifeguards * EXTRA_LIFEGUARD_PRICE;
  const snackTotal = input.snack ? input.participants * SNACK_PRICE : 0;
  const total = baseTotal + lifeguardExtraTotal + snackTotal;
  const crew = getCrewRequirements(input.participants, input.activity, {
    extraLifeguards,
    ...(input.kind ? { kind: input.kind } : {}),
  });
  const crewCost =
    (crew.instructors * HOURLY_RATE.profe + crew.lifeguards * HOURLY_RATE.guardavida) * input.blocks;
  const wearCost = getWearCost(input.activity, input.participants);
  return {
    unitPrice,
    baseTotal,
    lifeguardExtraTotal,
    snackTotal,
    total,
    depositAmount: Math.round(total * DEPOSIT_RATE),
    internalCost: crewCost + wearCost,
  };
}

export function isOpenWaterQualified(member: Pick<CrewMember, "specialties"> | undefined) {
  return Boolean(
    member?.specialties.some((specialty) => ["natación", "guardavidas"].includes(specialty.toLocaleLowerCase("es"))),
  );
}

export function hasOpenWaterQualifiedCrew(
  activity: Activity,
  orderId: string,
  assignments: Pick<CrewAssignment, "orderId" | "crewMemberId" | "role">[],
  crew: CrewMember[],
) {
  if (activity !== "Aguas abiertas") return true;
  const instructors = assignments.filter((item) => item.orderId === orderId && item.role === "profe");
  if (instructors.length === 0) return false;
  return instructors.every((item) => isOpenWaterQualified(crew.find((member) => member.id === item.crewMemberId)));
}

// ───────────────────────── Presupuestos: vigencia, versiones y seña ─────────────────────────
export function getProposalStatus(proposal: Proposal, now: Date): ProposalStatus {
  const open = ["presupuestada", "cambios_pedidos", "aprobada_sin_sena"].includes(proposal.status);
  if (open && proposal.validUntil && now.getTime() > new Date(proposal.validUntil).getTime()) return "vencida";
  return proposal.status;
}

/** Dentro de las 72 horas de aprobada se espera la seña; después sigue «Aprobada sin seña» y no reserva nada. */
export function isDepositWindowOpen(proposal: Proposal, now: Date) {
  const deadline = getDepositDeadline(proposal);
  return Boolean(deadline && now.getTime() <= deadline.getTime());
}

export function isLatestVersion(proposal: Proposal, proposals: Proposal[]) {
  return !proposals.some((item) => item.rootId === proposal.rootId && item.version > proposal.version);
}

export function getDepositDeadline(proposal: Proposal) {
  return proposal.approvedAt ? new Date(new Date(proposal.approvedAt).getTime() + DEPOSIT_WINDOW_HOURS * HOUR) : null;
}

export interface ProposalInput extends BudgetInput {
  groupId: string;
  requestedDate: string;
  shift: Shift;
  minAge: number;
  maxAge: number;
  notes: string;
}

function buildProposal(
  input: ProposalInput,
  now: Date,
  base: Pick<Proposal, "id" | "code" | "rootId" | "version" | "status">,
): Proposal {
  const errors = validateRequest(input);
  if (errors[0]) throw new Error(errors[0]);
  if (shiftStartDate(input.requestedDate, input.shift).getTime() <= now.getTime()) {
    throw new Error("La fecha solicitada tiene que ser futura");
  }
  const budget = calculateBudget(input);
  return {
    ...base,
    groupId: input.groupId,
    activity: input.activity,
    requestedDate: input.requestedDate,
    shift: input.shift,
    participants: input.participants,
    blocks: input.blocks,
    minAge: input.minAge,
    maxAge: input.maxAge,
    extraLifeguards: input.extraLifeguards ?? 0,
    snack: Boolean(input.snack),
    unitPrice: budget.unitPrice,
    lifeguardExtraTotal: budget.lifeguardExtraTotal,
    snackTotal: budget.snackTotal,
    total: budget.total,
    internalCost: budget.internalCost,
    depositAmount: budget.depositAmount,
    validUntil: base.status === "presupuestada" ? new Date(now.getTime() + BUDGET_VALID_DAYS * DAY).toISOString() : null,
    approvedAt: null,
    changeNote: "",
    notes: input.notes,
    createdAt: now.toISOString(),
  };
}

/** Quién carga una solicitud: coordinación para cualquier grupo; el responsable solo para el suyo y sin emitir versiones. */
export function getRequestBlocker(
  actor: { id: string; role: Role },
  group: Pick<Group, "responsibleId"> | undefined,
  isNewVersion = false,
): string | null {
  if (actor.role === "coordinacion") return null;
  if (actor.role !== "responsable") return "Tu rol no permite esta acción";
  if (isNewVersion) return "Las nuevas versiones del presupuesto las emite coordinación";
  if (!group || group.responsibleId !== actor.id) return "Solo podés cargar solicitudes para tu propio grupo";
  return null;
}

export function createProposal(data: OperationsData, input: ProposalInput, now: Date) {
  const id = uid();
  const proposal = buildProposal(input, now, {
    id,
    rootId: id,
    version: 1,
    status: "solicitud",
    code: `PRE-${String(1030 + new Set(data.proposals.map((item) => item.rootId)).size).padStart(5, "0")}`,
  });
  return { data: { ...data, proposals: [proposal, ...data.proposals] }, proposalId: id };
}

export function createProposalVersion(data: OperationsData, proposalId: string, input: ProposalInput, now: Date) {
  const current = data.proposals.find((item) => item.id === proposalId);
  if (!current) throw new Error("No se encontró el presupuesto");
  const versions = data.proposals.filter((item) => item.rootId === current.rootId);
  if (versions.some((item) => item.status === "confirmada")) {
    throw new Error("El precio quedó congelado con la seña; no admite nuevas versiones");
  }
  const id = uid();
  const proposal = buildProposal({ ...input, groupId: current.groupId }, now, {
    id,
    rootId: current.rootId,
    code: current.code,
    status: "presupuestada",
    version: Math.max(...versions.map((item) => item.version)) + 1,
  });
  return {
    data: {
      ...data,
      proposals: [
        proposal,
        ...data.proposals.map((item) =>
          item.rootId === current.rootId ? { ...item, status: "reemplazada" as const } : item,
        ),
      ],
    },
    proposalId: id,
  };
}

export function approveProposal(data: OperationsData, proposalId: string, now: Date): OperationsData {
  const proposal = data.proposals.find((item) => item.id === proposalId);
  if (!proposal) throw new Error("No se encontró el presupuesto");
  if (!isLatestVersion(proposal, data.proposals)) throw new Error("Solo se aprueba la última versión del presupuesto");
  const status = getProposalStatus(proposal, now);
  if (status === "vencida") throw new Error("El presupuesto venció a los 7 días; emití una nueva versión");
  if (status !== "presupuestada") throw new Error("Solo se aprueba un presupuesto enviado y sin cambios pendientes");
  return {
    ...data,
    proposals: data.proposals.map((item) =>
      item.id === proposalId ? { ...item, status: "aprobada_sin_sena", approvedAt: now.toISOString() } : item,
    ),
  };
}

/** De Solicitud a Presupuestada: desde acá corren los 7 días de vigencia. */
export function sendBudget(data: OperationsData, proposalId: string, now: Date): OperationsData {
  const proposal = data.proposals.find((item) => item.id === proposalId);
  if (!proposal || proposal.status !== "solicitud") throw new Error("La solicitud ya fue presupuestada");
  return {
    ...data,
    proposals: data.proposals.map((item) =>
      item.id === proposalId
        ? { ...item, status: "presupuestada", validUntil: new Date(now.getTime() + BUDGET_VALID_DAYS * DAY).toISOString() }
        : item,
    ),
  };
}

export function requestChanges(data: OperationsData, proposalId: string, note: string, now: Date): OperationsData {
  const proposal = data.proposals.find((item) => item.id === proposalId);
  if (!proposal) throw new Error("No se encontró el presupuesto");
  if (!isLatestVersion(proposal, data.proposals)) throw new Error("Los cambios se piden sobre la última versión");
  const status = getProposalStatus(proposal, now);
  if (status !== "presupuestada" && status !== "aprobada_sin_sena") throw new Error("Este presupuesto no admite pedidos de cambio");
  if (!note.trim()) throw new Error("Contá qué cambio pide el grupo");
  return {
    ...data,
    proposals: data.proposals.map((item) =>
      item.id === proposalId ? { ...item, status: "cambios_pedidos", approvedAt: null, changeNote: note.trim() } : item,
    ),
  };
}

export function getDepositBlocker(proposal: Proposal, proposals: Proposal[], now: Date): string | null {
  const status = getProposalStatus(proposal, now);
  if (!isLatestVersion(proposal, proposals)) return "Solo la última versión puede recibir la seña";
  if (status === "vencida") return "El presupuesto venció; emití una nueva versión";
  if (status !== "aprobada_sin_sena") return "El presupuesto tiene que estar aprobado";
  if (shiftStartDate(proposal.requestedDate, proposal.shift).getTime() <= now.getTime()) {
    return "La fecha solicitada ya pasó; emití una nueva versión";
  }
  return null;
}

// ───────────────────────── Mar por turno ─────────────────────────
export function getSeaStatus(slot: { date: string; shift: Shift }, reports: SeaReport[]): SeaStatus {
  return reports.find((item) => item.date === slot.date && item.shift === slot.shift)?.status ?? "pendiente";
}

/** Apto con restricciones habilita solo Peque Surf y orilla. */
export function seaBlocks(activity: Activity, status: SeaStatus) {
  return status === "no_apto" || (status === "restringido" && activity !== "Peque Surf");
}

// ───────────────────────── Recursos finitos por turno ─────────────────────────
export function isActiveOrder(order: Pick<Order, "status">) {
  return ["confirmada", "confirmada_faltantes", "en_alerta", "reprogramada"].includes(order.status);
}

type ResourceData = Pick<OperationsData, "inventory" | "reservations" | "crew" | "assignments" | "members">;
interface Need {
  memberId: string | null;
  category: ItemCategory;
  size: string | null;
  words: [string, string];
}

const WORDS: Record<ItemCategory, [string, string]> = {
  Tabla: ["tabla", "tablas"],
  SUP: ["tabla SUP", "tablas SUP"],
  Traje: ["traje", "trajes"],
  Boya: ["boya", "boyas"],
  Chaleco: ["chaleco", "chalecos"],
  Material: ["kit", "kits"],
};

function getNeeds(order: Order, members: GroupMember[]): Need[] {
  const rule = ACTIVITY_RULES[order.activity];
  const listed = members.filter((member) => member.orderId === order.id).slice(0, order.participants);
  const needs: Need[] = [];
  const push = (memberId: string | null, weightKg: number | null, wetsuitSize: string | null) => {
    if (rule.board) {
      needs.push({
        memberId,
        category: rule.board,
        size: weightKg === null ? null : boardSizeForWeight(order.activity, weightKg),
        words: WORDS[rule.board],
      });
    }
    needs.push({ memberId, category: "Traje", size: wetsuitSize, words: WORDS.Traje });
    if (rule.buoy) needs.push({ memberId, category: "Boya", size: null, words: WORDS.Boya });
  };
  for (const member of listed) push(member.id, member.weightKg, member.wetsuitSize);
  for (let index = listed.length; index < order.participants; index += 1) push(null, null, null);
  return needs;
}

function describeMissing(missing: Map<string, { count: number; need: Need }>) {
  return [...missing.values()].map(({ count, need }) => {
    const noun = count === 1 ? need.words[0] : need.words[1];
    const detail = need.size ? (need.category === "Traje" ? ` talle ${need.size}` : ` de ${need.size}`) : "";
    return `${count === 1 ? "Falta" : "Faltan"} ${count} ${noun}${detail}`;
  });
}

function addMissing(missing: Map<string, { count: number; need: Need }>, need: Need) {
  const key = `${need.category}|${need.size ?? ""}`;
  const entry = missing.get(key);
  if (entry) entry.count += 1;
  else missing.set(key, { count: 1, need });
}

function crewShortages(order: Order, assignments: CrewAssignment[], crew: CrewMember[]) {
  const required = getCrewRequirements(order.participants, order.activity, {
    extraLifeguards: order.extraLifeguards,
    kind: order.kind,
  });
  const own = assignments.filter((item) => item.orderId === order.id);
  const instructors = own.filter((item) => item.role === "profe");
  const qualified =
    order.activity === "Aguas abiertas"
      ? instructors.filter((item) => isOpenWaterQualified(crew.find((member) => member.id === item.crewMemberId)))
      : instructors;
  const lifeguards = own.filter((item) => item.role === "guardavida").length;
  const shortages: string[] = [];
  const missingInstructors = required.instructors - qualified.length;
  if (missingInstructors > 0) {
    shortages.push(
      `${missingInstructors === 1 ? "Falta" : "Faltan"} ${missingInstructors} ${missingInstructors === 1 ? "profe" : "profes"}${order.activity === "Aguas abiertas" ? " con natación o guardavidas" : ""}`,
    );
  }
  if (qualified.length < instructors.length) {
    shortages.push("Aguas abiertas exige que todos los profes tengan natación o guardavidas");
  }
  if (lifeguards < required.lifeguards) {
    const count = required.lifeguards - lifeguards;
    shortages.push(`${count === 1 ? "Falta" : "Faltan"} ${count} guardavidas`);
  }
  return shortages;
}

/** Faltantes de una orden según lo que tiene reservado hoy. */
export function getOrderShortages(order: Order, data: ResourceData) {
  const own = data.reservations.filter((item) => item.orderId === order.id);
  if (order.shortages?.length && own.length === 0 && !data.assignments.some((item) => item.orderId === order.id)) {
    return [...order.shortages];
  }
  const used = new Set<string>();
  const missing = new Map<string, { count: number; need: Need }>();
  for (const need of getNeeds(order, data.members)) {
    const match = own.find((reservation) => {
      if (used.has(reservation.id) || reservation.memberId !== need.memberId) return false;
      const item = data.inventory.find((candidate) => candidate.id === reservation.itemId);
      return item?.category === need.category && (need.size === null || item.size === need.size);
    });
    if (match) used.add(match.id);
    else addMissing(missing, need);
  }
  return [...describeMissing(missing), ...crewShortages(order, data.assignments, data.crew)];
}

/**
 * Reserva el equipo por medida y talle y arma la cuadrilla de una orden.
 * Nunca toma una unidad ni una persona ya reservada en el mismo turno por otra orden.
 */
export function allocateResources(order: Order, data: ResourceData, now = new Date()): AllocationResult {
  const sameSlot = (item: { date: string; shift: Shift }) => item.date === order.date && item.shift === order.shift;
  const takenElsewhere = new Set(
    data.reservations.filter((item) => item.orderId !== order.id && sameSlot(item)).map((item) => item.itemId),
  );
  const pool = data.inventory
    .filter((item) => item.status === "disponible" && !takenElsewhere.has(item.id))
    .sort((a, b) => a.assetCode.localeCompare(b.assetCode));
  const previous = data.reservations.filter((item) => item.orderId === order.id);
  const used = new Set<string>();
  const missing = new Map<string, { count: number; need: Need }>();
  const reservations: EquipmentReservation[] = [];

  const reserve = (need: Need, size: string | null) => {
    const item = pool.find(
      (candidate) => candidate.category === need.category && !used.has(candidate.id) && (size === null || candidate.size === size),
    );
    if (!item) return false;
    used.add(item.id);
    const existing = previous.find((reservation) => reservation.itemId === item.id);
    reservations.push({
      id: existing?.id ?? uid(),
      orderId: order.id,
      itemId: item.id,
      memberId: need.memberId,
      date: order.date,
      shift: order.shift,
      createdAt: existing?.createdAt ?? now.toISOString(),
    });
    return true;
  };

  const needs = getNeeds(order, data.members);
  // Primero quienes ya declararon peso y talle; después los cupos sin datos, con la medida más abundante.
  for (const need of needs.filter((item) => item.memberId !== null)) {
    if (!reserve(need, need.size)) addMissing(missing, need);
  }
  for (const need of needs.filter((item) => item.memberId === null)) {
    const stock = new Map<string, number>();
    for (const item of pool) {
      if (item.category === need.category && !used.has(item.id)) stock.set(item.size, (stock.get(item.size) ?? 0) + 1);
    }
    const [largest] = [...stock.entries()].sort((a, b) => b[1] - a[1]);
    if (!largest || !reserve(need, largest[0])) addMissing(missing, need);
  }

  const busy = new Set(
    data.assignments.filter((item) => item.orderId !== order.id && sameSlot(item)).map((item) => item.crewMemberId),
  );
  const isLifeguard = (member: CrewMember) => member.specialties.some((item) => item.toLocaleLowerCase("es") === "guardavidas");
  const fits = (member: CrewMember | undefined, role: "profe" | "guardavida") =>
    Boolean(
      member?.active &&
        !busy.has(member.id) &&
        (role === "guardavida" ? isLifeguard(member) : order.activity !== "Aguas abiertas" || isOpenWaterQualified(member)),
    );
  // Quien también es guardavidas se guarda para cuidar el agua: primero dan clase los que no lo son.
  const byRole = (role: "profe" | "guardavida") =>
    role === "profe" ? [...data.crew].sort((a, b) => Number(isLifeguard(a)) - Number(isLifeguard(b))) : data.crew;
  const assignments = data.assignments.filter(
    (item) => item.orderId === order.id && fits(data.crew.find((member) => member.id === item.crewMemberId), item.role),
  );
  const required = getCrewRequirements(order.participants, order.activity, {
    extraLifeguards: order.extraLifeguards,
    kind: order.kind,
  });
  for (const role of ["profe", "guardavida"] as const) {
    const target = role === "profe" ? required.instructors : required.lifeguards;
    for (const member of byRole(role)) {
      if (assignments.filter((item) => item.role === role).length >= target) break;
      if (!fits(member, role) || assignments.some((item) => item.crewMemberId === member.id)) continue;
      assignments.push({
        id: uid(),
        orderId: order.id,
        crewMemberId: member.id,
        role,
        date: order.date,
        shift: order.shift,
        hourlyRate: HOURLY_RATE[role],
        plannedHours: order.blocks,
        actualHours: null,
        settlementId: null,
      });
    }
  }
  return {
    reservations,
    assignments,
    shortages: [...describeMissing(missing), ...crewShortages(order, assignments, data.crew)],
  };
}

function replaceOrder(data: OperationsData, order: Order): OperationsData {
  return { ...data, orders: data.orders.map((item) => (item.id === order.id ? order : item)) };
}

function releaseResources(data: OperationsData, orderId: string): OperationsData {
  return {
    ...data,
    reservations: data.reservations.filter((item) => item.orderId !== orderId),
    assignments: data.assignments.filter((item) => item.orderId !== orderId),
  };
}

/** Reserva equipo y cuadrilla y deja la orden en Confirmada, Confirmada con faltantes o En alerta. */
export function refreshOrder(data: OperationsData, orderId: string, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order || !isActiveOrder(order)) return data;
  const result = allocateResources(order, data, now);
  const blocked = seaBlocks(order.activity, getSeaStatus(order, data.seaReports));
  const next: Order = {
    ...order,
    status: blocked ? "en_alerta" : result.shortages.length ? "confirmada_faltantes" : order.originalDate ? "reprogramada" : "confirmada",
    shortages: result.shortages,
    alertSince: blocked ? (order.alertSince ?? now.toISOString()) : null,
  };
  const released = releaseResources(data, orderId);
  // La orden puede quedar Confirmada con faltantes, pero nunca reserva una parte del equipo
  // o de la cuadrilla: cuando se resuelve el faltante se asigna todo en un único reintento.
  const complete = result.shortages.length === 0;
  return replaceOrder(
    {
      ...released,
      reservations: complete ? [...released.reservations, ...result.reservations] : released.reservations,
      assignments: complete ? [...released.assignments, ...result.assignments] : released.assignments,
    },
    next,
  );
}

export function getShortageDeadline(order: Order) {
  return new Date(shiftStartDate(order.date, order.shift).getTime() - SHORTAGE_RESOLVE_HOURS * HOUR);
}

function nextOrderCode(data: OperationsData, date: string) {
  return `JOR-${date.slice(0, 4)}-${String(data.orders.length + 41).padStart(3, "0")}`;
}

function movement(input: Omit<Movement, "id" | "createdAt" | "date"> & { date?: string }, now: Date): Movement {
  return { ...input, id: uid(), date: input.date ?? toDateKey(now), createdAt: now.toISOString() };
}

// ───────────────────────── Seña y confirmación en una sola operación ─────────────────────────
export function registerDeposit(
  data: OperationsData,
  proposalId: string,
  payment: { method: PaymentMethod; date?: string },
  now: Date,
) {
  const proposal = data.proposals.find((item) => item.id === proposalId);
  if (!proposal) throw new Error("No se encontró el presupuesto");
  const blocker = getDepositBlocker(proposal, data.proposals, now);
  if (blocker) throw new Error(blocker);
  const order: Order = {
    id: uid(),
    code: nextOrderCode(data, proposal.requestedDate),
    kind: "grupo",
    proposalId: proposal.id,
    groupId: proposal.groupId,
    studentName: null,
    activity: proposal.activity,
    date: proposal.requestedDate,
    shift: proposal.shift,
    ...getOrderTimes(proposal.shift, proposal.blocks, proposal.activity),
    participants: proposal.participants,
    blocks: proposal.blocks,
    extraLifeguards: proposal.extraLifeguards,
    snack: proposal.snack,
    unitPrice: proposal.unitPrice,
    total: proposal.total,
    depositAmount: proposal.depositAmount,
    status: "confirmada",
    rescheduleCount: 0,
    originalDate: null,
    alertSince: null,
    returnChecked: false,
    closedAt: null,
    cancelledAt: null,
    meetingPoint: MEETING_POINT,
    createdAt: now.toISOString(),
  };
  const withOrder: OperationsData = {
    ...data,
    orders: [order, ...data.orders],
    proposals: data.proposals.map((item) => (item.id === proposalId ? { ...item, status: "confirmada" } : item)),
    members: data.members.map((item) => (item.requestId === proposal.rootId ? { ...item, orderId: order.id } : item)),
    movements: [
      movement(
        {
          orderId: order.id,
          type: "cobro",
          concept: `Seña 40 % · ${proposal.code}`,
          amount: proposal.depositAmount,
          direction: "entrada",
          method: payment.method,
          activity: proposal.activity,
          recipientId: null,
          settlementId: null,
          ...(payment.date ? { date: payment.date } : {}),
        },
        now,
      ),
      ...data.movements,
    ],
  };
  return { data: refreshOrder(withOrder, order.id, now), orderId: order.id };
}

export interface IndividualClassInput {
  studentName: string;
  activity: Activity;
  date: string;
  shift: Shift;
  age: number;
  weightKg: number;
  wetsuitSize: string;
}

/** Las clases individuales también reservan equipo y profe. */
export function createIndividualClass(data: OperationsData, input: IndividualClassInput, now: Date) {
  const errors = validateRequest({ ...input, participants: 1, blocks: 1, minAge: input.age, maxAge: input.age, kind: "individual" });
  if (errors[0]) throw new Error(errors[0]);
  if (shiftStartDate(input.date, input.shift).getTime() <= now.getTime()) throw new Error("Elegí un turno futuro");
  const budget = calculateBudget({ activity: input.activity, participants: 1, blocks: 1, kind: "individual" });
  const order: Order = {
    id: uid(),
    code: nextOrderCode(data, input.date).replace("JOR", "IND"),
    kind: "individual",
    proposalId: null,
    groupId: null,
    studentName: input.studentName,
    activity: input.activity,
    date: input.date,
    shift: input.shift,
    ...getOrderTimes(input.shift, 1),
    participants: 1,
    blocks: 1,
    extraLifeguards: 0,
    snack: false,
    unitPrice: budget.unitPrice,
    total: budget.total,
    depositAmount: 0,
    status: "confirmada",
    rescheduleCount: 0,
    originalDate: null,
    alertSince: null,
    returnChecked: false,
    closedAt: null,
    cancelledAt: null,
    meetingPoint: MEETING_POINT,
    createdAt: now.toISOString(),
  };
  const member: GroupMember = {
    id: uid(),
    requestId: null,
    orderId: order.id,
    fullName: input.studentName,
    age: input.age,
    weightKg: input.weightKg,
    wetsuitSize: input.wetsuitSize,
    experience: "Principiante",
    medicalNotes: "",
    present: null,
  };
  const next = { ...data, orders: [order, ...data.orders], members: [...data.members, member] };
  return { data: refreshOrder(next, order.id, now), orderId: order.id };
}

// ───────────────────────── Integrantes ─────────────────────────
export type MemberInput = Omit<GroupMember, "id" | "present" | "requestId" | "orderId"> &
  ({ orderId: string; proposalId?: never } | { proposalId: string; orderId?: never });

/** La lista se puede cargar desde la solicitud, para que la seña ya reserve por medida y talle. */
export function addMember(data: OperationsData, input: MemberInput, now: Date): OperationsData {
  const { orderId, proposalId, ...fields } = input;
  const proposal = proposalId ? data.proposals.find((item) => item.id === proposalId) : undefined;
  const order = orderId
    ? data.orders.find((item) => item.id === orderId)
    : data.orders.find((item) => proposal && isActiveOrder(item) && data.proposals.find((p) => p.id === item.proposalId)?.rootId === proposal.rootId);
  const source = order ?? proposal;
  if (!source || (order && !isActiveOrder(order))) throw new Error("La lista ya no admite cambios");
  const requestId = proposal?.rootId ?? data.proposals.find((item) => item.id === order?.proposalId)?.rootId ?? null;
  const listed = data.members.filter((item) => (order ? item.orderId === order.id : item.requestId === requestId));
  if (listed.length >= source.participants) throw new Error(`Está presupuestado para ${source.participants} integrantes`);
  const ageError = order?.kind === "individual" ? null : checkMemberAge(source.activity, fields.age);
  if (ageError) throw new Error(ageError);
  if (!(fields.weightKg > 0)) throw new Error("Cargá el peso declarado para elegir la medida de tabla");
  const member: GroupMember = { ...fields, id: uid(), requestId, orderId: order?.id ?? null, present: null };
  const next = { ...data, members: [...data.members, member] };
  return order ? refreshOrder(next, order.id, now) : next;
}

/** Alternativa ante un faltante: pasar a un integrante a otro talle disponible. */
export function updateMemberSize(data: OperationsData, memberId: string, wetsuitSize: string, now: Date): OperationsData {
  const member = data.members.find((item) => item.id === memberId);
  if (!member) throw new Error("No se encontró al integrante");
  const order = data.orders.find((item) => item.id === member.orderId);
  if (order && !isActiveOrder(order)) throw new Error("La lista ya no admite cambios");
  const next = { ...data, members: data.members.map((item) => (item.id === memberId ? { ...item, wetsuitSize } : item)) };
  return order ? refreshOrder(next, order.id, now) : next;
}

// ───────────────────────── Mar: alerta, reprogramación y devolución ─────────────────────────
export function setSeaReport(
  data: OperationsData,
  input: Pick<SeaReport, "date" | "shift" | "status" | "notes">,
  now: Date,
): OperationsData {
  const existing = data.seaReports.find((item) => item.date === input.date && item.shift === input.shift);
  const report: SeaReport = { ...input, id: existing?.id ?? uid(), updatedAt: now.toISOString() };
  let next: OperationsData = {
    ...data,
    seaReports: [report, ...data.seaReports.filter((item) => item.id !== report.id)],
  };
  for (const order of data.orders) {
    if (isActiveOrder(order) && order.date === input.date && order.shift === input.shift) {
      next = refreshOrder(next, order.id, now);
    }
  }
  return next;
}

export function getAlertDeadline(order: Order) {
  return order.alertSince ? new Date(new Date(order.alertSince).getTime() + ALERT_AGREEMENT_DAYS * DAY) : null;
}

export function rescheduleOrder(data: OperationsData, orderId: string, date: string, shift: Shift, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order) throw new Error("No se encontró la orden");
  const bySea = order.status === "en_alerta";
  if (!bySea && order.status !== "confirmada_faltantes") {
    throw new Error("Solo se mueve una orden en alerta por el mar o con faltantes");
  }
  if (bySea && order.rescheduleCount >= 1) throw new Error("Esta orden ya usó su reprogramación sin costo");
  if (date === order.date && shift === order.shift) throw new Error("Elegí otra fecha o turno");
  if (shiftStartDate(date, shift).getTime() <= now.getTime()) throw new Error("Elegí una fecha futura");
  const candidate: Order = {
    ...order,
    date,
    shift,
    ...getOrderTimes(shift, order.blocks, order.activity),
    status: "reprogramada",
    alertSince: null,
    rescheduleCount: order.rescheduleCount + (bySea ? 1 : 0),
    originalDate: order.originalDate ?? order.date,
  };
  if (seaBlocks(order.activity, getSeaStatus(candidate, data.seaReports))) {
    throw new Error("El mar de ese turno no habilita esta actividad");
  }
  const released = releaseResources(data, orderId);
  const result = allocateResources(candidate, released, now);
  if (result.shortages.length) {
    throw new Error(`No hay equipo y cuadrilla disponibles en ese turno: ${result.shortages.join(", ")}`);
  }
  return replaceOrder(
    {
      ...released,
      reservations: [...released.reservations, ...result.reservations],
      assignments: [...released.assignments, ...result.assignments],
    },
    candidate,
  );
}

// ───────────────────────── Cobros, saldo y devoluciones ─────────────────────────
export function getPaid(orderId: string, movements: Movement[]) {
  return movements
    .filter((item) => item.orderId === orderId)
    .reduce((sum, item) => sum + (item.type === "cobro" ? item.amount : item.type === "devolucion" ? -item.amount : 0), 0);
}

export function getBalance(order: Order, movements: Movement[]) {
  if (order.status === "cancelada") return 0;
  const adjustments = movements
    .filter((item) => item.orderId === order.id && item.type === "ajuste")
    .reduce((sum, item) => sum + (item.direction === "entrada" ? item.amount : -item.amount), 0);
  return Math.max(0, order.total - getPaid(order.id, movements) - adjustments);
}

function refundAndRelease(data: OperationsData, order: Order, amount: number, concept: string, now: Date) {
  const released = releaseResources(data, order.id);
  return replaceOrder(
    {
      ...released,
      movements:
        amount > 0
          ? [
              movement(
                { orderId: order.id, type: "devolucion", concept, amount, direction: "salida", method: "Transferencia", activity: order.activity, recipientId: null, settlementId: null },
                now,
              ),
              ...released.movements,
            ]
          : released.movements,
    },
    { ...order, status: "cancelada", cancelledAt: now.toISOString(), alertSince: null },
  );
}

/** Sin acuerdo de reprogramación en 15 días se devuelve el 100 % de lo pagado. */
export function refundAlertOrder(data: OperationsData, orderId: string, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  const deadline = order ? getAlertDeadline(order) : null;
  if (!order || order.status !== "en_alerta" || !deadline) throw new Error("La orden no está en alerta por el mar");
  if (now.getTime() < deadline.getTime()) {
    throw new Error(`La devolución total corresponde recién a los ${ALERT_AGREEMENT_DAYS} días sin acuerdo`);
  }
  return refundAndRelease(data, order, getPaid(order.id, data.movements), "Devolución 100 % · sin acuerdo de reprogramación", now);
}

/** Cancelación del grupo: más de 7 días 100 % de la seña, entre 7 y 2 días 50 %, menos de 48 horas nada. */
export function getCancellationRefund(order: Order, movements: Movement[], now: Date) {
  const hours = (shiftStartDate(order.date, order.shift).getTime() - now.getTime()) / HOUR;
  const rate = hours > 7 * 24 ? 1 : hours >= 48 ? 0.5 : 0;
  const depositPaid = Math.max(0, Math.min(order.depositAmount, getPaid(order.id, movements)));
  return { rate, amount: Math.round(depositPaid * rate) };
}

export function cancelOrder(data: OperationsData, orderId: string, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order || !isActiveOrder(order)) throw new Error("La orden ya no se puede cancelar");
  const refund = getCancellationRefund(order, data.movements, now);
  return refundAndRelease(
    data,
    order,
    refund.amount,
    `Devolución ${Math.round(refund.rate * 100)} % de la seña · cancelación del grupo`,
    now,
  );
}

// ───────────────────────── Cierre de jornada ─────────────────────────
export function setAttendance(data: OperationsData, memberId: string, present: boolean): OperationsData {
  const member = data.members.find((item) => item.id === memberId);
  const order = data.orders.find((item) => item.id === member?.orderId);
  if (!member || !order || !isActiveOrder(order)) throw new Error("La jornada ya está cerrada");
  return { ...data, members: data.members.map((item) => (item.id === memberId ? { ...item, present } : item)) };
}

export function saveCrewHours(data: OperationsData, assignmentId: string, hours: number): OperationsData {
  const assignment = data.assignments.find((item) => item.id === assignmentId);
  const order = data.orders.find((item) => item.id === assignment?.orderId);
  if (!assignment || !order) throw new Error("No se encontró la asignación");
  if (assignment.settlementId) throw new Error("La liquidación ya fue emitida; corregí con un ajuste en la siguiente");
  if (!isActiveOrder(order)) throw new Error("La jornada ya está cerrada; corregí con un ajuste en la liquidación");
  if (!(hours >= 0 && hours <= 12)) throw new Error("Cargá las horas reales, entre 0 y 12");
  return {
    ...data,
    assignments: data.assignments.map((item) => (item.id === assignmentId ? { ...item, actualHours: hours } : item)),
  };
}

export function confirmReturn(data: OperationsData, orderId: string): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order || !isActiveOrder(order)) throw new Error("La jornada ya está cerrada");
  return replaceOrder(data, { ...order, returnChecked: true });
}

export function getCloseBlockers(order: Order, data: OperationsData, now: Date): string[] {
  const blockers: string[] = [];
  if (order.status === "en_alerta") blockers.push("La orden está en alerta por el mar");
  if (shiftStartDate(order.date, order.shift).getTime() > now.getTime()) blockers.push("La jornada todavía no empezó");
  const own = data.assignments.filter((item) => item.orderId === order.id);
  if (!own.length) blockers.push("No hay cuadrilla asignada");
  if (own.some((item) => item.actualHours === null)) blockers.push("Falta que la cuadrilla cargue sus horas reales");
  if (data.members.some((item) => item.orderId === order.id && item.present === null)) {
    blockers.push("Falta marcar presentes en la lista");
  }
  if (!order.returnChecked) blockers.push("Falta el control de devolución del equipo");
  return blockers;
}

export function getUsedUnits(order: Order, members: GroupMember[]) {
  const listed = members.filter((item) => item.orderId === order.id);
  return listed.length ? listed.filter((item) => item.present).length : order.participants;
}

/** Al cerrar se imputa a la disciplina el costo de cuadrilla por horas reales y el desgaste del equipo usado. */
export function closeOrder(data: OperationsData, orderId: string, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === orderId);
  if (!order || !isActiveOrder(order)) throw new Error("La orden ya está cerrada");
  const [blocker] = getCloseBlockers(order, data, now);
  if (blocker) throw new Error(blocker);
  const crewCost = data.assignments
    .filter((item) => item.orderId === orderId)
    .reduce((sum, item) => sum + (item.actualHours ?? 0) * item.hourlyRate, 0);
  const used = getUsedUnits(order, data.members);
  const wear = getWearCost(order.activity, used);
  const base = { orderId, direction: "interno", method: "Interno", activity: order.activity, recipientId: null, settlementId: null } as const;
  const internal: Movement[] = [];
  if (crewCost > 0) internal.push(movement({ ...base, type: "costo_cuadrilla", concept: `Cuadrilla por horas reales · ${order.code}`, amount: crewCost }, now));
  if (wear > 0) internal.push(movement({ ...base, type: "desgaste", concept: `Desgaste de equipo (${used} en uso) · ${order.code}`, amount: wear }, now));
  return replaceOrder(
    { ...data, movements: [...internal, ...data.movements] },
    { ...order, status: "cerrada", closedAt: now.toISOString() },
  );
}

// ───────────────────────── Daños y reparaciones ─────────────────────────
export function reportDamage(
  data: OperationsData,
  input: Pick<DamageReport, "itemId" | "orderId" | "description" | "repairCost">,
  now: Date,
): OperationsData {
  if (!data.inventory.some((item) => item.id === input.itemId)) throw new Error("No se encontró el equipo");
  const report: DamageReport = { ...input, id: uid(), status: "en_reparacion", reportedAt: now.toISOString(), repairedAt: null };
  const today = toDateKey(now);
  const affected = data.reservations.filter((item) => item.itemId === input.itemId && item.date >= today).map((item) => item.orderId);
  let next: OperationsData = {
    ...data,
    damages: [report, ...data.damages],
    inventory: data.inventory.map((item) => (item.id === input.itemId ? { ...item, status: "en_reparacion" } : item)),
  };
  // Lo que estaba reservado a futuro con esa unidad se vuelve a buscar; si no aparece, la orden queda con faltantes.
  for (const orderId of new Set(affected)) {
    if (orderId !== input.orderId) next = refreshOrder(next, orderId, now);
  }
  return next;
}

export function repairDamage(data: OperationsData, damageId: string, now: Date): OperationsData {
  const report = data.damages.find((item) => item.id === damageId);
  if (!report || report.status === "reparado") throw new Error("El daño ya figura reparado");
  const damages = data.damages.map((item) =>
    item.id === damageId ? { ...item, status: "reparado" as const, repairedAt: now.toISOString() } : item,
  );
  const stillBroken = damages.some((item) => item.itemId === report.itemId && item.status === "en_reparacion");
  return {
    ...data,
    damages,
    inventory: data.inventory.map((item) =>
      item.id === report.itemId && !stillBroken ? { ...item, status: "disponible" } : item,
    ),
  };
}

/** El secado es temporal: no crea daño ni costo, y volver a disponible exige que ya esté seco. */
export function setItemDrying(data: OperationsData, itemId: string, drying: boolean, now: Date): OperationsData {
  const item = data.inventory.find((unit) => unit.id === itemId);
  if (!item || (drying ? item.status !== "disponible" : item.status !== "secando")) {
    throw new Error(drying ? "Solo se pone a secar equipo disponible" : "Solo se marca seco el equipo que está secándose");
  }
  let next: OperationsData = { ...data, inventory: data.inventory.map((unit) => unit.id === itemId ? { ...unit, status: drying ? "secando" : "disponible" } : unit) };
  if (drying) {
    const affected = data.reservations.filter((reservation) => reservation.itemId === itemId && reservation.date >= toDateKey(now));
    for (const orderId of new Set(affected.map((reservation) => reservation.orderId))) next = refreshOrder(next, orderId, now);
  }
  return next;
}

export function retireItem(data: OperationsData, itemId: string, now: Date): OperationsData {
  const today = toDateKey(now);
  const affected = data.reservations.filter((item) => item.itemId === itemId && item.date >= today).map((item) => item.orderId);
  let next: OperationsData = {
    ...data,
    inventory: data.inventory.map((item) => (item.id === itemId ? { ...item, status: "baja" } : item)),
  };
  for (const orderId of new Set(affected)) next = refreshOrder(next, orderId, now);
  return next;
}

// ───────────────────────── Estados que dependen de la hora ─────────────────────────
export function shiftEndDate(date: string, shift: Shift) {
  return new Date(`${date}T${pad(SHIFT_HOURS[shift].end)}:00:00-03:00`);
}

/** En curso mientras dura el turno; Realizada cuando terminó y falta el cierre. */
export function getOrderStatus(order: Order, now: Date): OrderDisplayStatus {
  if (!["confirmada", "confirmada_faltantes", "reprogramada"].includes(order.status)) return order.status;
  if (now.getTime() >= shiftEndDate(order.date, order.shift).getTime()) return "realizada";
  if (now.getTime() >= shiftStartDate(order.date, order.shift).getTime()) return "en_curso";
  return order.status;
}

/** Cada turno de cada fecha arranca con todo disponible: Reservado y En uso se miran contra un turno. */
export function getItemStatus(
  item: InventoryItem,
  reservations: EquipmentReservation[],
  now: Date,
  slot?: { date: string; shift: Shift },
): ItemDisplayStatus {
  if (item.status !== "disponible") return item.status;
  const today = toDateKey(now);
  const own = reservations.filter((reservation) => reservation.itemId === item.id);
  const inUse = own.some(
    (reservation) =>
      now.getTime() >= shiftStartDate(reservation.date, reservation.shift).getTime() &&
      now.getTime() < shiftEndDate(reservation.date, reservation.shift).getTime(),
  );
  if (inUse && (!slot || slot.date === today)) return "en_uso";
  const reserved = slot
    ? own.some((reservation) => reservation.date === slot.date && reservation.shift === slot.shift)
    : own.some((reservation) => shiftEndDate(reservation.date, reservation.shift).getTime() > now.getTime());
  return reserved ? "reservado" : "disponible";
}

// ───────────────────────── Liquidación quincenal ─────────────────────────
export function fortnightOf(date: string) {
  return `${date.slice(0, 7)}-${Number(date.slice(8, 10)) <= 15 ? 1 : 2}`;
}

export function nextFortnight(period: string) {
  const [year = "2026", month = "01", half = "1"] = period.split("-");
  if (half === "1") return `${year}-${month}-2`;
  const next = new Date(Date.UTC(Number(year), Number(month), 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-1`;
}

export function fortnightLabel(period: string) {
  const [year = "2026", month = "01", half = "1"] = period.split("-");
  const name = new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(Number(year), Number(month) - 1, 1)),
  );
  return `${half === "1" ? "1.ª" : "2.ª"} quincena de ${name} ${year}`;
}

/** Borradores: horas de órdenes y clases individuales cerradas que todavía no entraron en una liquidación emitida. */
export function getDraftSettlements(
  data: Pick<OperationsData, "assignments" | "orders" | "settlements" | "adjustments">,
): SettlementDraft[] {
  const drafts = new Map<string, SettlementDraft>();
  const ensure = (crewMemberId: string, period: string) => {
    const key = `${crewMemberId}|${period}`;
    let draft = drafts.get(key);
    if (!draft) {
      draft = { crewMemberId, period, lines: [], hours: 0, amount: 0, adjustments: [], adjustmentTotal: 0, total: 0 };
      drafts.set(key, draft);
    }
    return draft;
  };
  for (const assignment of data.assignments) {
    const order = data.orders.find((item) => item.id === assignment.orderId);
    if (!order || order.status !== "cerrada" || assignment.settlementId || assignment.actualHours === null) continue;
    const line: SettlementLine = {
      assignmentId: assignment.id,
      orderId: order.id,
      orderCode: order.code,
      date: order.date,
      label: order.kind === "individual" ? "Clase individual" : order.activity,
      hours: assignment.actualHours,
      hourlyRate: assignment.hourlyRate,
      amount: assignment.actualHours * assignment.hourlyRate,
    };
    ensure(assignment.crewMemberId, fortnightOf(order.date)).lines.push(line);
  }
  // Una liquidación emitida no se edita: su corrección entra en la siguiente del mismo profe.
  for (const adjustment of data.adjustments) {
    if (adjustment.appliedSettlementId) continue;
    const source = data.settlements.find((item) => item.id === adjustment.sourceSettlementId);
    if (!source) continue;
    const later = [...drafts.values()]
      .filter((draft) => draft.crewMemberId === adjustment.crewMemberId && draft.period > source.period && draft.lines.length)
      .sort((a, b) => a.period.localeCompare(b.period))[0];
    ensure(adjustment.crewMemberId, later?.period ?? nextFortnight(source.period)).adjustments.push(adjustment);
  }
  return [...drafts.values()]
    .map((draft) => {
      const hours = draft.lines.reduce((sum, line) => sum + line.hours, 0);
      const amount = draft.lines.reduce((sum, line) => sum + line.amount, 0);
      const adjustmentTotal = draft.adjustments.reduce((sum, item) => sum + item.amount, 0);
      return { ...draft, hours, amount, adjustmentTotal, total: amount + adjustmentTotal };
    })
    .sort((a, b) => b.period.localeCompare(a.period));
}

export function issueSettlement(data: OperationsData, crewMemberId: string, period: string, now: Date): OperationsData {
  const draft = getDraftSettlements(data).find((item) => item.crewMemberId === crewMemberId && item.period === period);
  if (!draft) throw new Error("No hay un borrador para esa quincena");
  const settlement: Settlement = {
    id: uid(),
    crewMemberId,
    period,
    status: "emitida",
    lines: draft.lines,
    hours: draft.hours,
    amount: draft.amount,
    adjustmentTotal: draft.adjustmentTotal,
    total: draft.total,
    issuedAt: now.toISOString(),
    paidAt: null,
  };
  const lineIds = new Set(draft.lines.map((line) => line.assignmentId));
  const adjustmentIds = new Set(draft.adjustments.map((item) => item.id));
  return {
    ...data,
    settlements: [settlement, ...data.settlements],
    assignments: data.assignments.map((item) => (lineIds.has(item.id) ? { ...item, settlementId: settlement.id } : item)),
    adjustments: data.adjustments.map((item) =>
      adjustmentIds.has(item.id) ? { ...item, appliedSettlementId: settlement.id } : item,
    ),
  };
}

export function paySettlement(data: OperationsData, settlementId: string, method: PaymentMethod, now: Date): OperationsData {
  const settlement = data.settlements.find((item) => item.id === settlementId);
  if (!settlement) throw new Error("No se encontró la liquidación");
  if (settlement.status !== "emitida") throw new Error("Solo se paga una liquidación emitida");
  const member = data.crew.find((item) => item.id === settlement.crewMemberId);
  return {
    ...data,
    settlements: data.settlements.map((item) =>
      item.id === settlementId ? { ...item, status: "pagada", paidAt: now.toISOString() } : item,
    ),
    movements:
      settlement.total > 0
        ? [
            movement(
              {
                orderId: null,
                type: "liquidacion",
                concept: `Liquidación ${member?.fullName ?? "cuadrilla"} · ${fortnightLabel(settlement.period)}`,
                amount: settlement.total,
                direction: "salida",
                method,
                activity: null,
                recipientId: member?.profileId ?? null,
                settlementId,
              },
              now,
            ),
            ...data.movements,
          ]
        : data.movements,
  };
}

export function addSettlementAdjustment(
  data: OperationsData,
  settlementId: string,
  amount: number,
  reason: string,
  now: Date,
): OperationsData {
  const settlement = data.settlements.find((item) => item.id === settlementId);
  if (!settlement) throw new Error("Los ajustes corrigen una liquidación ya emitida");
  if (!Number.isFinite(amount) || amount === 0) throw new Error("El ajuste necesita un importe distinto de cero");
  if (!reason.trim()) throw new Error("Contá el motivo del ajuste");
  const adjustment: SettlementAdjustment = {
    id: uid(),
    crewMemberId: settlement.crewMemberId,
    amount,
    reason: reason.trim(),
    sourceSettlementId: settlementId,
    appliedSettlementId: null,
    createdAt: now.toISOString(),
  };
  return { ...data, adjustments: [adjustment, ...data.adjustments] };
}

// ───────────────────────── Movimientos manuales (nunca se borran) ─────────────────────────
export function addManualMovement(
  data: OperationsData,
  input: Pick<Movement, "orderId" | "type" | "concept" | "amount" | "method" | "direction"> & { date?: string },
  now: Date,
): OperationsData {
  const order = data.orders.find((item) => item.id === input.orderId);
  if (!order) throw new Error("No se encontró la orden");
  if (input.type !== "cobro" && input.type !== "ajuste") throw new Error("A mano solo se cargan cobros y ajustes");
  if (!(input.amount > 0)) throw new Error("El importe tiene que ser mayor que cero");
  return {
    ...data,
    movements: [
      movement(
        {
          orderId: order.id,
          type: input.type,
          concept: input.concept,
          amount: input.amount,
          direction: input.type === "cobro" ? "entrada" : input.direction,
          method: input.method,
          activity: order.activity,
          recipientId: null,
          settlementId: null,
          ...(input.date ? { date: input.date } : {}),
        },
        now,
      ),
      ...data.movements,
    ],
  };
}

// ───────────────────────── Bitácora de comandos ─────────────────────────
export function commandPayload(payload: Record<string, unknown>) {
  return JSON.stringify(Object.fromEntries(Object.entries(payload).sort(([a], [b]) => a.localeCompare(b))));
}

export interface CommandInput extends Pick<Command, "id" | "type" | "label" | "targetId"> {
  payload: Record<string, unknown>;
}

/**
 * Idempotencia del comando: el mismo id y los mismos datos devuelven el resultado guardado
 * sin ejecutar otra vez; cambiar los datos rechaza antes de tocar el estado de dominio.
 */
export function executeCommand<T>(
  data: OperationsData,
  input: CommandInput,
  actor: Actor,
  now: Date,
  operation: (current: OperationsData) => { data: OperationsData; result: T },
): { data: OperationsData; result: T } {
  const payload = commandPayload(input.payload);
  const previous = data.commands.find((item) => item.id === input.id);
  if (previous) {
    if (previous.type !== input.type || previous.payload !== payload) {
      throw new Error("El id de comando ya se usó con otros datos; no se escribió ningún cambio");
    }
    if (previous.status === "rechazado") throw new Error(previous.reason ?? "El comando ya fue rechazado");
    return { data, result: (previous.result ? JSON.parse(previous.result) : undefined) as T };
  }
  const outcome = operation(data);
  const recorded = recordCommand(
    outcome.data,
    { ...input, payload, result: JSON.stringify(outcome.result ?? null) },
    actor,
    { event: `${input.type}:aplicado` },
    now,
  );
  return { data: recorded, result: outcome.result };
}

/** Un mismo id no se registra dos veces; las revisiones de los aplicados son consecutivas. */
export function recordCommand(
  data: OperationsData,
  input: Pick<Command, "id" | "type" | "label" | "targetId"> & Partial<Pick<Command, "payload" | "result">>,
  actor: Actor,
  outcome: { event: string } | { reason: string },
  now: Date,
): OperationsData {
  if (data.commands.some((item) => item.id === input.id)) return data;
  const applied = "event" in outcome;
  const command: Command = {
    ...input,
    actorId: actor.id,
    actorName: actor.name,
    status: applied ? "aplicado" : "rechazado",
    revision: applied ? Math.max(0, ...data.commands.map((item) => item.revision ?? 0)) + 1 : null,
    event: applied ? outcome.event : null,
    reason: applied ? null : outcome.reason,
    createdAt: now.toISOString(),
  };
  return { ...data, commands: [command, ...data.commands] };
}

// ───────────────────────── Cambios propuestos y revisión ─────────────────────────
export type ChangeInput =
  | { kind: "cambiar_talle"; orderId: string; memberId: string; wetsuitSize: string; reason: string }
  | { kind: "mover_turno"; orderId: string; date: string; shift: Shift; reason: string };

export function proposeChange(data: OperationsData, input: ChangeInput, actor: Actor, now: Date): OperationsData {
  const order = data.orders.find((item) => item.id === input.orderId);
  if (!order || !isActiveOrder(order)) throw new Error("Solo se proponen cambios sobre una orden vigente");
  if (!input.reason.trim()) throw new Error("Contá el motivo del cambio");
  if (input.kind === "cambiar_talle" && !data.members.some((item) => item.id === input.memberId && item.orderId === order.id)) {
    throw new Error("El integrante no pertenece a esta orden");
  }
  const proposal: ChangeProposal = {
    id: uid(),
    kind: input.kind,
    orderId: order.id,
    memberId: input.kind === "cambiar_talle" ? input.memberId : null,
    wetsuitSize: input.kind === "cambiar_talle" ? input.wetsuitSize : null,
    date: input.kind === "mover_turno" ? input.date : null,
    shift: input.kind === "mover_turno" ? input.shift : null,
    reason: input.reason.trim(),
    status: "pendiente",
    revision: 1,
    createdBy: actor.id,
    createdByName: actor.name,
    reviewedBy: null,
    reviewedByName: null,
    reviewNote: "",
    createdAt: now.toISOString(),
    reviewedAt: null,
  };
  return { ...data, changeProposals: [proposal, ...data.changeProposals] };
}

/** Quien propone no revisa. Aprobar aplica el cambio con las mismas reglas que una acción directa. */
export function reviewChange(
  data: OperationsData,
  changeId: string,
  approve: boolean,
  note: string,
  reviewer: Actor,
  now: Date,
  expectedRevision?: number,
): OperationsData {
  const change = data.changeProposals.find((item) => item.id === changeId);
  if (!change || change.status !== "pendiente") throw new Error("El cambio ya fue revisado");
  if (expectedRevision !== undefined && expectedRevision !== (change.revision ?? 1)) {
    throw new Error("La revisión está desactualizada; recargá el cambio antes de revisarlo");
  }
  if (change.createdBy === reviewer.id) throw new Error("Quien propone un cambio no puede revisarlo");
  if (!approve && !note.trim()) throw new Error("Contá por qué se rechaza");
  let next = data;
  if (approve && change.kind === "cambiar_talle" && change.memberId && change.wetsuitSize) {
    next = updateMemberSize(data, change.memberId, change.wetsuitSize, now);
  }
  if (approve && change.kind === "mover_turno" && change.date && change.shift) {
    next = rescheduleOrder(data, change.orderId, change.date, change.shift, now);
  }
  return {
    ...next,
    changeProposals: next.changeProposals.map((item) =>
      item.id === changeId
        ? { ...item, status: approve ? "aprobada" : "rechazada", revision: (item.revision ?? 1) + 1, reviewedBy: reviewer.id, reviewedByName: reviewer.name, reviewNote: note.trim(), reviewedAt: now.toISOString() }
        : item,
    ),
  };
}
