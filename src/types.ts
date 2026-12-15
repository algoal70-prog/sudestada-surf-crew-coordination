export const ACTIVITIES = [
  "Surf en grupo",
  "Surf en familia",
  "Peque Surf",
  "SUP",
  "Aguas abiertas",
] as const;

export type Activity = (typeof ACTIVITIES)[number];
export type Role = "coordinacion" | "responsable" | "profe" | "equipo";
export type Shift = "Mañana" | "Tarde";
export type ProposalStatus = "consulta" | "cotizada" | "aceptada" | "convertida";
export type OrderStatus =
  | "borrador"
  | "confirmada"
  | "lista"
  | "realizada"
  | "rendida"
  | "liquidada"
  | "suspendida";
export type SeaStatus = "pendiente" | "apto" | "restringido" | "suspendido";
export type MovementType = "factura" | "cobro" | "liquidacion" | "ajuste";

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
  kind: "Colegio" | "Empresa" | "Familias" | "Club";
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
  groupId: string;
  activity: Activity;
  requestedDate: string;
  shift: Shift;
  participants: number;
  blocks: number;
  unitPrice: number;
  total: number;
  status: ProposalStatus;
  validUntil: string;
  notes: string;
  createdAt: string;
}

export interface Order {
  id: string;
  code: string;
  proposalId: string;
  groupId: string;
  activity: Activity;
  date: string;
  shift: Shift;
  startTime: string;
  endTime: string;
  participants: number;
  blocks: number;
  status: OrderStatus;
  seaStatus: SeaStatus;
  seaNotes: string;
  meetingPoint: string;
  total: number;
  createdAt: string;
}

export interface GroupMember {
  id: string;
  orderId: string;
  fullName: string;
  age: number;
  wetsuitSize: string;
  experience: "Primera vez" | "Principiante" | "Intermedio" | "Avanzado";
  medicalNotes: string;
}

export interface InventoryItem {
  id: string;
  assetCode: string;
  name: string;
  category: "Tabla" | "Traje" | "SUP" | "Accesorio";
  size: string;
  status: "disponible" | "mantenimiento" | "dañado";
  condition: "Nuevo" | "Bueno" | "Regular";
  purchaseDate: string;
}

export interface EquipmentReservation {
  id: string;
  orderId: string;
  itemId: string;
  createdAt: string;
}

export interface CrewMember {
  id: string;
  profileId: string | null;
  fullName: string;
  phone: string;
  role: "profe" | "guardavida";
  specialties: string[];
  dayRate: number;
  active: boolean;
}

export interface CrewAssignment {
  id: string;
  orderId: string;
  crewMemberId: string;
  role: "profe" | "guardavida";
  amount: number;
  settled: boolean;
}

export interface Movement {
  id: string;
  orderId: string;
  type: MovementType;
  concept: string;
  amount: number;
  direction: "entrada" | "salida" | "informativo";
  method: "Transferencia" | "Efectivo" | "Interno";
  recipientId?: string | null;
  date: string;
  createdAt: string;
}

export interface DamageReport {
  id: string;
  itemId: string;
  orderId: string | null;
  description: string;
  status: "abierto" | "en_reparacion" | "resuelto";
  estimatedCost: number;
  reportedAt: string;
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
  movements: Movement[];
  damages: DamageReport[];
}

export interface AllocationResult {
  reservations: EquipmentReservation[];
  assignments: CrewAssignment[];
  shortages: string[];
}
