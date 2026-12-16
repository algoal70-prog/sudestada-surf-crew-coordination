export const ACTIVITIES = [
  "Surf en grupo",
  "Surf en familia",
  "Peque Surf",
  "SUP",
  "Aguas abiertas",
] as const;
export const SHIFTS = ["Mañana", "Mediodía", "Tarde"] as const;
export const WETSUIT_SIZES = ["XS", "S", "M", "L", "XL"] as const;
export const GROUP_KINDS = [
  "Colegio",
  "Universidad",
  "Egresados",
  "Cumpleaños de 15",
  "Despedida",
  "Equipo de trabajo",
  "Gimnasio o club deportivo",
  "Familia",
] as const;

export type Activity = (typeof ACTIVITIES)[number];
export type Shift = (typeof SHIFTS)[number];
export type Role = "coordinacion" | "responsable" | "profe" | "equipo";
export type ProposalStatus =
  | "solicitud"
  | "presupuestada"
  | "cambios_pedidos"
  | "aprobada_sin_sena"
  | "confirmada"
  | "reemplazada"
  | "vencida";
/** Estados guardados de una orden. En curso y Realizada se deducen de la hora del turno. */
export type OrderStatus = "confirmada" | "confirmada_faltantes" | "en_alerta" | "reprogramada" | "cerrada" | "cancelada";
export type OrderDisplayStatus = OrderStatus | "en_curso" | "realizada";
export type ItemDisplayStatus = "secando" | "disponible" | "reservado" | "en_uso" | "en_reparacion" | "baja";
export type OrderKind = "grupo" | "individual";
export type SeaStatus = "pendiente" | "apto" | "restringido" | "no_apto";
export type MovementType =
  | "cobro"
  | "devolucion"
  | "ajuste"
  | "costo_cuadrilla"
  | "desgaste"
  | "liquidacion";
export type PaymentMethod = "Transferencia" | "Efectivo" | "Interno";
export type SettlementStatus = "borrador" | "emitida" | "pagada";

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  specialty?: string;
}

export interface Group {
  id: string;
  name: string;
  kind: (typeof GROUP_KINDS)[number];
  contactName: string;
  email: string;
  phone: string;
  responsibleId: string;
  ageRange: string;
  notes: string;
}

export interface Proposal {
  id: string;
  code: string;
  rootId: string;
  version: number;
  groupId: string;
  activity: Activity;
  requestedDate: string;
  shift: Shift;
  participants: number;
  blocks: number;
  minAge: number;
  maxAge: number;
  extraLifeguards: number;
  snack: boolean;
  unitPrice: number;
  lifeguardExtraTotal: number;
  snackTotal: number;
  total: number;
  internalCost: number;
  depositAmount: number;
  status: ProposalStatus;
  validUntil: string | null;
  approvedAt: string | null;
  changeNote: string;
  notes: string;
  createdAt: string;
}

export interface Order {
  id: string;
  code: string;
  kind: OrderKind;
  proposalId: string | null;
  groupId: string | null;
  studentName: string | null;
  activity: Activity;
  date: string;
  shift: Shift;
  startTime: string;
  endTime: string;
  participants: number;
  blocks: number;
  extraLifeguards: number;
  snack: boolean;
  unitPrice: number;
  total: number;
  depositAmount: number;
  status: OrderStatus;
  /** Faltantes del último intento; se conservan aunque no quede ninguna reserva parcial. */
  shortages?: string[];
  rescheduleCount: number;
  originalDate: string | null;
  alertSince: string | null;
  returnChecked: boolean;
  closedAt: string | null;
  cancelledAt: string | null;
  meetingPoint: string;
  createdAt: string;
}

export interface GroupMember {
  id: string;
  /** Solicitud a la que pertenece: la lista se carga antes de la seña para reservar por medida y talle. */
  requestId: string | null;
  orderId: string | null;
  fullName: string;
  age: number;
  weightKg: number;
  wetsuitSize: string;
  experience: "Primera vez" | "Principiante" | "Intermedio" | "Avanzado";
  medicalNotes: string;
  present: boolean | null;
}

export type ItemCategory = "Tabla" | "SUP" | "Traje" | "Boya" | "Chaleco" | "Material";

export interface InventoryItem {
  id: string;
  assetCode: string;
  name: string;
  category: ItemCategory;
  size: string;
  status: "disponible" | "secando" | "en_reparacion" | "baja";
  condition: "Nuevo" | "Bueno" | "Regular";
  purchaseDate: string;
}

export interface EquipmentReservation {
  id: string;
  orderId: string;
  itemId: string;
  memberId: string | null;
  date: string;
  shift: Shift;
  createdAt: string;
}

export interface CrewMember {
  id: string;
  profileId: string | null;
  fullName: string;
  phone: string;
  specialties: string[];
  active: boolean;
}

export interface CrewAssignment {
  id: string;
  orderId: string;
  crewMemberId: string;
  role: "profe" | "guardavida";
  date: string;
  shift: Shift;
  hourlyRate: number;
  plannedHours: number;
  actualHours: number | null;
  settlementId: string | null;
}

export interface SeaReport {
  id: string;
  date: string;
  shift: Shift;
  status: Exclude<SeaStatus, "pendiente">;
  notes: string;
  updatedAt: string;
}

export interface Movement {
  id: string;
  orderId: string | null;
  type: MovementType;
  concept: string;
  amount: number;
  direction: "entrada" | "salida" | "interno";
  method: PaymentMethod;
  activity: Activity | null;
  recipientId: string | null;
  settlementId: string | null;
  date: string;
  createdAt: string;
}

export interface DamageReport {
  id: string;
  itemId: string;
  orderId: string | null;
  description: string;
  repairCost: number;
  status: "en_reparacion" | "reparado";
  reportedAt: string;
  repairedAt: string | null;
}

export interface SettlementLine {
  assignmentId: string;
  orderId: string;
  orderCode: string;
  date: string;
  label: string;
  hours: number;
  hourlyRate: number;
  amount: number;
}

export interface Settlement {
  id: string;
  crewMemberId: string;
  period: string;
  status: Exclude<SettlementStatus, "borrador">;
  lines: SettlementLine[];
  hours: number;
  amount: number;
  adjustmentTotal: number;
  total: number;
  issuedAt: string;
  paidAt: string | null;
}

export interface SettlementAdjustment {
  id: string;
  crewMemberId: string;
  amount: number;
  reason: string;
  sourceSettlementId: string;
  appliedSettlementId: string | null;
  createdAt: string;
}

export interface SettlementDraft {
  crewMemberId: string;
  period: string;
  lines: SettlementLine[];
  hours: number;
  amount: number;
  adjustments: SettlementAdjustment[];
  adjustmentTotal: number;
  total: number;
}

/** Bitácora: cada acción es un comando con id propio; solo los aplicados reciben revisión y evento. */
export interface Command {
  id: string;
  type: string;
  label: string;
  targetId: string | null;
  actorId: string;
  actorName: string;
  status: "aplicado" | "rechazado";
  revision: number | null;
  event: string | null;
  reason: string | null;
  /** Datos y resultado serializados para repetir un comando sin volver a ejecutarlo. */
  payload?: string;
  result?: string | null;
  createdAt: string;
}

export type ChangeKind = "cambiar_talle" | "mover_turno";

/** Cambio propuesto sobre un registro existente: lo crea una persona y lo revisa otra. */
export interface ChangeProposal {
  id: string;
  kind: ChangeKind;
  orderId: string;
  memberId: string | null;
  wetsuitSize: string | null;
  date: string | null;
  shift: Shift | null;
  reason: string;
  status: "pendiente" | "aprobada" | "rechazada";
  /** Revisión optimista: cambia al revisar y evita aplicar una decisión vieja. */
  revision?: number;
  createdBy: string;
  createdByName: string;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewNote: string;
  createdAt: string;
  reviewedAt: string | null;
}

export interface Actor {
  id: string;
  name: string;
}

export interface OperationsData {
  groups: Group[];
  proposals: Proposal[];
  orders: Order[];
  members: GroupMember[];
  inventory: InventoryItem[];
  reservations: EquipmentReservation[];
  crew: CrewMember[];
  assignments: CrewAssignment[];
  seaReports: SeaReport[];
  movements: Movement[];
  damages: DamageReport[];
  settlements: Settlement[];
  adjustments: SettlementAdjustment[];
  commands: Command[];
  changeProposals: ChangeProposal[];
}

export interface AllocationResult {
  reservations: EquipmentReservation[];
  assignments: CrewAssignment[];
  shortages: string[];
}
