import { describe, expect, it } from "vitest";
import {
  addMember,
  addSettlementAdjustment,
  allocateResources,
  approveProposal,
  boardSizeForWeight,
  calculateBudget,
  cancelOrder,
  closeOrder,
  confirmReturn,
  createIndividualClass,
  createProposal,
  createProposalVersion,
  executeCommand,
  proposeChange,
  recordCommand,
  reviewChange,
  getOrderShortages,
  getOrderStatus,
  isDepositWindowOpen,
  sendBudget,
  updateMemberSize,
  fortnightOf,
  getBalance,
  getBlockSchedule,
  getCancellationRefund,
  getCrewRequirements,
  getDraftSettlements,
  getProposalStatus,
  getRequestBlocker,
  hasOpenWaterQualifiedCrew,
  issueSettlement,
  paySettlement,
  refundAlertOrder,
  registerDeposit,
  repairDamage,
  reportDamage,
  rescheduleOrder,
  saveCrewHours,
  setAttendance,
  setSeaReport,
  validateRequest,
  type ProposalInput,
} from "@/lib/business";
import type { CrewMember, InventoryItem, ItemCategory, OperationsData, Order } from "@/types";

const NOW = new Date("2026-12-01T10:00:00-03:00");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);

function items(category: ItemCategory, size: string, count: number, prefix: string): InventoryItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index + 1}`, assetCode: `${prefix}-${String(index + 1).padStart(3, "0")}`, name: category, category, size, status: "disponible", condition: "Bueno", purchaseDate: "2025-10-01",
  }));
}
function crewMember(id: string, specialties: string[]): CrewMember {
  return { id, profileId: null, fullName: id, phone: "", specialties, active: true };
}
function world(overrides: Partial<OperationsData> = {}): OperationsData {
  return {
    groups: [{ id: "g1", name: "Colegio", kind: "Colegio", contactName: "", email: "", phone: "", responsibleId: "r1", ageRange: "", notes: "" }],
    proposals: [], orders: [], members: [], reservations: [], assignments: [], seaReports: [], movements: [], damages: [], settlements: [], adjustments: [], commands: [], changeProposals: [],
    inventory: [...items("Tabla", "7 pies", 4, "T7"), ...items("Tabla", "8 pies", 8, "T8"), ...items("Traje", "M", 8, "TM"), ...items("Traje", "S", 4, "TS"), ...items("SUP", `10'6"`, 4, "SUP"), ...items("Boya", "Única", 4, "BOY")],
    crew: [crewMember("p1", ["surf", "natación"]), crewMember("p2", ["surf"]), crewMember("p3", ["surf", "guardavidas"]), crewMember("gv1", ["guardavidas"]), crewMember("gv2", ["guardavidas"])],
    ...overrides,
  };
}
const request: ProposalInput = { groupId: "g1", activity: "Surf en grupo", requestedDate: "2026-12-20", shift: "Mañana", participants: 10, blocks: 2, minAge: 12, maxAge: 15, notes: "" };

/** Presupuesto enviado, aprobado y señado: devuelve el mundo con la orden creada. */
function confirmed(input: Partial<ProposalInput> = {}, base = world(), at = NOW) {
  const created = createProposal(base, { ...request, ...input }, at);
  const approved = approveProposal(sendBudget(created.data, created.proposalId, at), created.proposalId, at);
  const result = registerDeposit(approved, created.proposalId, { method: "Transferencia" }, at);
  const order = result.data.orders.find((item) => item.id === result.orderId) as Order;
  return { data: result.data, order, proposalId: created.proposalId };
}
const orderOf = (data: OperationsData, id: string) => data.orders.find((item) => item.id === id) as Order;

describe("Turnos y bloques", () => {
  it("la mañana va de 9 a 12, el mediodía de 12 a 15 y la tarde de 15 a 19, con bloques de 50 minutos más 10 de cambio", () => {
    expect(getBlockSchedule("Mañana", 3)).toEqual([{ start: "09:00", end: "09:50" }, { start: "10:00", end: "10:50" }, { start: "11:00", end: "11:50" }]);
    expect(getBlockSchedule("Mediodía", 1)).toEqual([{ start: "12:00", end: "12:50" }]);
    expect(getBlockSchedule("Tarde", 2)[1]).toEqual({ start: "16:00", end: "16:50" });
  });
  it("Peque Surf dura 40 minutos", () => {
    expect(getBlockSchedule("Mañana", 1, "Peque Surf")).toEqual([{ start: "09:00", end: "09:40" }]);
  });
  it("un turno admite hasta 3 bloques por orden", () => {
    expect(() => getBlockSchedule("Tarde", 4)).toThrow("hasta 3 bloques");
    expect(validateRequest({ ...request, blocks: 4 })).toContain("Un turno admite hasta 3 bloques por orden");
  });
});

describe("Mínimos y edades", () => {
  const check = (activity: ProposalInput["activity"], participants: number, minAge: number, maxAge: number) =>
    validateRequest({ activity, participants, blocks: 1, minAge, maxAge });
  it("surf en grupo se arma desde 8 integrantes", () => {
    expect(check("Surf en grupo", 7, 12, 15)).toHaveLength(1);
    expect(check("Surf en grupo", 8, 12, 15)).toEqual([]);
  });
  it("surf en familia pide 4 integrantes y edad mínima de 6 años", () => {
    expect(check("Surf en familia", 3, 6, 40)).toHaveLength(1);
    expect(check("Surf en familia", 4, 5, 40)).toHaveLength(1);
    expect(check("Surf en familia", 4, 6, 40)).toEqual([]);
  });
  it("Peque Surf es de 4 a 7 años", () => {
    expect(check("Peque Surf", 4, 3, 7)).toHaveLength(1);
    expect(check("Peque Surf", 4, 4, 8)).toHaveLength(1);
    expect(check("Peque Surf", 4, 4, 7)).toEqual([]);
  });
  it("SUP y aguas abiertas piden 4 integrantes y edad mínima de 12 años", () => {
    for (const activity of ["SUP", "Aguas abiertas"] as const) {
      expect(check(activity, 3, 12, 30)).toHaveLength(1);
      expect(check(activity, 4, 11, 30)).toHaveLength(1);
      expect(check(activity, 4, 12, 30)).toEqual([]);
    }
  });
  it("la lista no acepta un integrante fuera de la edad de la disciplina", () => {
    const { data, order } = confirmed({ activity: "Peque Surf", participants: 4, blocks: 1, minAge: 4, maxAge: 7 });
    expect(() => addMember(data, { orderId: order.id, fullName: "Ana", age: 8, weightKg: 28, wetsuitSize: "S", experience: "Primera vez", medicalNotes: "" }, NOW)).toThrow("4 a 7 años");
  });
});

describe("Proporción de cuadrilla", () => {
  it("1 profe cada 6 en surf en grupo, 4 en familia, 2 en Peque Surf, 4 en SUP y 3 en aguas abiertas", () => {
    expect(getCrewRequirements(12, "Surf en grupo").instructors).toBe(2);
    expect(getCrewRequirements(12, "Surf en familia").instructors).toBe(3);
    expect(getCrewRequirements(12, "Peque Surf").instructors).toBe(6);
    expect(getCrewRequirements(12, "SUP").instructors).toBe(3);
    expect(getCrewRequirements(12, "Aguas abiertas").instructors).toBe(4);
  });
  it("toda orden lleva un guardavidas y uno más cada 20 integrantes", () => {
    expect(getCrewRequirements(1, "Surf en grupo").lifeguards).toBe(1);
    expect(getCrewRequirements(20, "Surf en grupo").lifeguards).toBe(1);
    expect(getCrewRequirements(21, "Surf en grupo").lifeguards).toBe(2);
    expect(getCrewRequirements(41, "Surf en grupo").lifeguards).toBe(3);
  });
  it("aguas abiertas exige que todos los profes tengan natación o guardavidas", () => {
    const crew = [crewMember("c1", ["surf"]), crewMember("c2", ["surf", "natación"])];
    expect(hasOpenWaterQualifiedCrew("Aguas abiertas", "o1", [{ orderId: "o1", crewMemberId: "c1", role: "profe" }], crew)).toBe(false);
    expect(hasOpenWaterQualifiedCrew("Aguas abiertas", "o1", [{ orderId: "o1", crewMemberId: "c2", role: "profe" }], crew)).toBe(true);
    const { data, order } = confirmed({ activity: "Aguas abiertas", participants: 4, blocks: 1, minAge: 16, maxAge: 30 });
    const profes = data.assignments.filter((item) => item.orderId === order.id && item.role === "profe").map((item) => item.crewMemberId);
    expect(profes).toEqual(["p1", "p3"]);
  });
});

describe("Equipo", () => {
  it("cada integrante recibe la tabla de su peso y el traje de su talle", () => {
    expect(boardSizeForWeight("Surf en grupo", 30)).toBe("6 pies");
    expect(boardSizeForWeight("Surf en grupo", 50)).toBe("7 pies");
    expect(boardSizeForWeight("Surf en grupo", 70)).toBe("8 pies");
    expect(boardSizeForWeight("Surf en grupo", 81)).toBe("9 pies");
    expect(boardSizeForWeight("SUP", 75)).toBe(`10'6"`);
    expect(boardSizeForWeight("SUP", 76)).toBe(`11'6"`);
    const { data, order } = confirmed({ participants: 8, blocks: 1 });
    const next = addMember(data, { orderId: order.id, fullName: "Beto", age: 13, weightKg: 50, wetsuitSize: "S", experience: "Primera vez", medicalNotes: "" }, NOW);
    const member = next.members[0];
    const sizes = next.reservations.filter((item) => item.memberId === member?.id).map((item) => next.inventory.find((unit) => unit.id === item.itemId)?.size);
    expect(sizes.sort()).toEqual(["7 pies", "S"]);
    expect(next.reservations.filter((item) => item.orderId === order.id)).toHaveLength(16);
  });
  it("aguas abiertas solo usa traje y boya", () => {
    const { data, order } = confirmed({ activity: "Aguas abiertas", participants: 4, blocks: 1, minAge: 16, maxAge: 30 });
    const categories = data.reservations.filter((item) => item.orderId === order.id).map((item) => data.inventory.find((unit) => unit.id === item.itemId)?.category);
    expect(categories.filter((item) => item === "Traje")).toHaveLength(4);
    expect(categories.filter((item) => item === "Boya")).toHaveLength(4);
    expect(categories.filter((item) => item === "Tabla" || item === "SUP")).toHaveLength(0);
  });
  it("una tabla o un traje reservado en un turno no se reserva en otra orden del mismo turno", () => {
    const first = confirmed({ participants: 8, blocks: 1 });
    const second = confirmed({ participants: 8, blocks: 1 }, first.data);
    const itemIds = second.data.reservations.map((item) => `${item.itemId}|${item.date}|${item.shift}`);
    expect(new Set(itemIds).size).toBe(itemIds.length);
    expect(second.order.status).toBe("confirmada_faltantes");
    const otherShift = confirmed({ participants: 8, blocks: 1, shift: "Tarde" }, first.data);
    expect(otherShift.order.status).toBe("confirmada");
  });
  it("las clases individuales también reservan equipo y profe", () => {
    const result = createIndividualClass(world(), { studentName: "Alumno 1", activity: "Surf en grupo", date: "2026-12-20", shift: "Tarde", age: 30, weightKg: 62, wetsuitSize: "M" }, NOW);
    expect(result.data.orders[0]).toMatchObject({ total: 45000, startTime: "15:00", endTime: "15:50" });
    expect(result.data.reservations.filter((item) => item.orderId === result.orderId)).toHaveLength(2);
    expect(result.data.assignments.filter((item) => item.orderId === result.orderId).map((item) => item.role)).toEqual(["profe"]);
    const group = confirmed({ participants: 12, blocks: 1, shift: "Tarde" }, result.data);
    expect(group.data.assignments.filter((item) => item.orderId === group.order.id && item.role === "profe").map((item) => item.crewMemberId)).not.toContain("p1");
  });
  it("las clases individuales son de surf o SUP, de un bloque y desde los 4 años", () => {
    const single = { studentName: "Alumno 1", date: "2026-12-20", shift: "Tarde", weightKg: 20, wetsuitSize: "S" } as const;
    expect(() => createIndividualClass(world(), { ...single, activity: "Surf en grupo", age: 3 }, NOW)).toThrow("desde los 4 años");
    expect(() => createIndividualClass(world(), { ...single, activity: "Aguas abiertas", age: 20 }, NOW)).toThrow("surf o de SUP");
    expect(createIndividualClass(world(), { ...single, activity: "Surf en grupo", age: 4 }, NOW).data.orders).toHaveLength(1);
  });
  it("la lista cargada en la solicitud ya reserva por talle al registrar la seña", () => {
    const created = createProposal(world(), { ...request, participants: 8, blocks: 1 }, NOW);
    const listed = addMember(created.data, { proposalId: created.proposalId, fullName: "Integrante 1", age: 13, weightKg: 50, wetsuitSize: "S", experience: "Primera vez", medicalNotes: "" }, NOW);
    const approved = approveProposal(sendBudget(listed, created.proposalId, NOW), created.proposalId, NOW);
    expect(approved.reservations).toHaveLength(0);
    const result = registerDeposit(approved, created.proposalId, { method: "Efectivo" }, NOW);
    const member = result.data.members[0]!;
    expect(member.orderId).toBe(result.orderId);
    expect(result.data.reservations.filter((item) => item.memberId === member.id)).toHaveLength(2);
  });
});

describe("Presupuesto", () => {
  it("cobra por integrante y por bloque según la disciplina, más guardavidas extra y refrigerio", () => {
    expect(calculateBudget({ activity: "Surf en grupo", participants: 10, blocks: 2 }).total).toBe(440000);
    expect(calculateBudget({ activity: "Surf en familia", participants: 1, blocks: 1 }).total).toBe(26000);
    expect(calculateBudget({ activity: "Peque Surf", participants: 1, blocks: 1 }).total).toBe(24000);
    expect(calculateBudget({ activity: "SUP", participants: 1, blocks: 1 }).total).toBe(25000);
    expect(calculateBudget({ activity: "Aguas abiertas", participants: 1, blocks: 1 }).total).toBe(28000);
    const full = calculateBudget({ activity: "Surf en grupo", participants: 10, blocks: 2, extraLifeguards: 1, snack: true });
    expect(full.lifeguardExtraTotal).toBe(60000);
    expect(full.snackTotal).toBe(65000);
    expect(full.total).toBe(565000);
  });
  it("el costo interno suma horas de profes por tarifa y desgaste de equipo", () => {
    // 2 profes × $18.000 + 1 guardavidas × $20.000, por 2 bloques, más 10 tablas × $1.500 y 10 trajes × $1.000
    expect(calculateBudget({ activity: "Surf en grupo", participants: 10, blocks: 2 }).internalCost).toBe(112000 + 25000);
  });
  it("vence a los 7 días", () => {
    const created = createProposal(world(), request, NOW);
    expect(created.data.proposals[0]?.status).toBe("solicitud");
    const data = sendBudget(created.data, created.proposalId, NOW);
    const proposalId = created.proposalId;
    const proposal = data.proposals[0]!;
    expect(getProposalStatus(proposal, hoursLater(7 * 24 - 1))).toBe("presupuestada");
    expect(getProposalStatus(proposal, hoursLater(7 * 24 + 1))).toBe("vencida");
    expect(() => approveProposal(data, proposalId, hoursLater(7 * 24 + 1))).toThrow("venció");
  });
  it("solo se aprueba la última versión", () => {
    const first = createProposal(world(), request, NOW);
    const second = createProposalVersion(first.data, first.proposalId, { ...request, participants: 12 }, NOW);
    expect(() => approveProposal(second.data, first.proposalId, NOW)).toThrow("última versión");
    expect(approveProposal(second.data, second.proposalId, NOW).proposals.find((item) => item.id === second.proposalId)?.status).toBe("aprobada_sin_sena");
  });
  it("el precio se congela con la seña", () => {
    const { data, order, proposalId } = confirmed();
    expect(order.total).toBe(440000);
    expect(() => createProposalVersion(data, proposalId, { ...request, participants: 20 }, NOW)).toThrow("congelado");
  });
});

describe("Seña y confirmación", () => {
  it("la seña es del 40 %", () => {
    const { data, order } = confirmed();
    expect(order.depositAmount).toBe(176000);
    expect(data.movements.filter((item) => item.type === "cobro").map((item) => item.amount)).toEqual([176000]);
    expect(getBalance(order, data.movements)).toBe(264000);
  });
  it("sin seña en 72 horas vuelve a «Aprobado sin seña» y no reserva nada", () => {
    const created = createProposal(world(), request, NOW);
    const approved = approveProposal(sendBudget(created.data, created.proposalId, NOW), created.proposalId, NOW);
    const proposal = approved.proposals[0]!;
    expect(isDepositWindowOpen(proposal, hoursLater(71))).toBe(true);
    expect(isDepositWindowOpen(proposal, hoursLater(73))).toBe(false);
    expect(getProposalStatus(proposal, hoursLater(73))).toBe("aprobada_sin_sena");
    expect(approved.reservations).toHaveLength(0);
    expect(approved.assignments).toHaveLength(0);
    expect(approved.orders).toHaveLength(0);
  });
  it("al registrar la seña se reservan equipo y cuadrilla en una sola operación", () => {
    const { data, order } = confirmed();
    expect(order.status).toBe("confirmada");
    expect(data.reservations.filter((item) => item.orderId === order.id)).toHaveLength(20);
    expect(data.assignments.filter((item) => item.orderId === order.id).map((item) => item.role).sort()).toEqual(["guardavida", "profe", "profe"]);
  });
  it("si falta equipo o profes la orden queda «Confirmada con faltantes» y sin reservas parciales", () => {
    const { data, order } = confirmed({ participants: 24, blocks: 1 });
    expect(order.status).toBe("confirmada_faltantes");
    expect(data.reservations.filter((item) => item.orderId === order.id)).toHaveLength(0);
    expect(data.assignments.filter((item) => item.orderId === order.id)).toHaveLength(0);
  });
  it("no confirma si faltan profes o el guardavidas aunque haya equipo suficiente", () => {
    const { data, order } = confirmed({ participants: 8, blocks: 1 }, world({ crew: [crewMember("p1", ["surf"])] }));
    expect(order.status).toBe("confirmada_faltantes");
    expect(order.shortages).toEqual(expect.arrayContaining(["Falta 1 profe", "Falta 1 guardavidas"]));
    expect(data.reservations.filter((item) => item.orderId === order.id)).toHaveLength(0);
    expect(data.assignments.filter((item) => item.orderId === order.id)).toHaveLength(0);
  });
  it("confirmar dos veces el mismo presupuesto no duplica la orden, la seña ni los recursos", () => {
    const { data, order, proposalId } = confirmed({ participants: 8, blocks: 1 });
    expect(() => registerDeposit(data, proposalId, { method: "Transferencia" }, NOW)).toThrow("aprobado");
    expect(data.orders.filter((item) => item.proposalId === proposalId)).toHaveLength(1);
    expect(data.movements.filter((item) => item.orderId === order.id && item.type === "cobro")).toHaveLength(1);
    expect(data.reservations.filter((item) => item.orderId === order.id)).toHaveLength(16);
    expect(data.assignments.filter((item) => item.orderId === order.id)).toHaveLength(3);
  });
  it("un traje faltante no reserva parcialmente y el reintento confirma una sola asignación", () => {
    const scarce = world({ inventory: world().inventory.filter((item) => !(item.category === "Traje" && item.id === "TM-8")) });
    const created = createProposal(scarce, { ...request, participants: 8, blocks: 1 }, NOW);
    let listed = created.data;
    for (let index = 0; index < 8; index += 1) listed = addMember(listed, { proposalId: created.proposalId, fullName: `Integrante ${index + 1}`, age: 13, weightKg: 60, wetsuitSize: "M", experience: "Primera vez", medicalNotes: "" }, NOW);
    const approved = approveProposal(sendBudget(listed, created.proposalId, NOW), created.proposalId, NOW);
    const first = registerDeposit(approved, created.proposalId, { method: "Transferencia" }, NOW);
    expect(first.data.reservations.filter((item) => item.orderId === first.orderId)).toHaveLength(0);
    expect(first.data.assignments.filter((item) => item.orderId === first.orderId)).toHaveLength(0);
    const resolved = updateMemberSize(first.data, first.data.members[0]!.id, "S", NOW);
    const retried = updateMemberSize(resolved, resolved.members[0]!.id, "S", NOW);
    expect(orderOf(retried, first.orderId).status).toBe("confirmada");
    expect(retried.reservations.filter((item) => item.orderId === first.orderId)).toHaveLength(16);
    expect(retried.assignments.filter((item) => item.orderId === first.orderId)).toHaveLength(3);
    expect(new Set(retried.reservations.map((item) => item.id)).size).toBe(retried.reservations.length);
    expect(new Set(retried.assignments.map((item) => item.id)).size).toBe(retried.assignments.length);
  });
});

describe("Estado del mar", () => {
  it("un turno no apto pone la orden «En alerta» y conserva la seña", () => {
    const { data, order } = confirmed();
    const next = setSeaReport(data, { date: order.date, shift: order.shift, status: "no_apto", notes: "" }, NOW);
    expect(orderOf(next, order.id).status).toBe("en_alerta");
    expect(next.movements.filter((item) => item.type === "devolucion")).toHaveLength(0);
  });
  it("apto con restricciones habilita solo Peque Surf", () => {
    const surf = confirmed();
    const both = confirmed({ activity: "Peque Surf", participants: 2, blocks: 1, minAge: 4, maxAge: 7, shift: "Tarde" }, surf.data);
    let next = setSeaReport(both.data, { date: "2026-12-20", shift: "Mañana", status: "restringido", notes: "" }, NOW);
    next = setSeaReport(next, { date: "2026-12-20", shift: "Tarde", status: "restringido", notes: "" }, NOW);
    expect(orderOf(next, surf.order.id).status).toBe("en_alerta");
    expect(orderOf(next, both.order.id).status).toBe("confirmada");
  });
  it("se reprograma una sola vez sin costo, a una fecha con equipo y cuadrilla disponibles", () => {
    const { data, order } = confirmed();
    const alerted = setSeaReport(data, { date: order.date, shift: order.shift, status: "no_apto", notes: "" }, NOW);
    const busy = confirmed({ requestedDate: "2026-12-22", participants: 10 }, alerted);
    expect(() => rescheduleOrder(busy.data, order.id, "2026-12-22", "Mañana", NOW)).toThrow("No hay equipo y cuadrilla");
    const moved = rescheduleOrder(busy.data, order.id, "2026-12-23", "Mañana", NOW);
    expect(orderOf(moved, order.id)).toMatchObject({ status: "reprogramada", date: "2026-12-23", rescheduleCount: 1, total: 440000 });
    expect(moved.reservations.filter((item) => item.orderId === order.id).every((item) => item.date === "2026-12-23")).toBe(true);
    const again = setSeaReport(moved, { date: "2026-12-23", shift: "Mañana", status: "no_apto", notes: "" }, NOW);
    expect(() => rescheduleOrder(again, order.id, "2026-12-26", "Mañana", NOW)).toThrow("ya usó");
  });
  it("sin acuerdo en 15 días se devuelve el 100 % de lo pagado", () => {
    const { data, order } = confirmed();
    const alerted = setSeaReport(data, { date: order.date, shift: order.shift, status: "no_apto", notes: "" }, NOW);
    expect(() => refundAlertOrder(alerted, order.id, hoursLater(14 * 24))).toThrow("15 días");
    const refunded = refundAlertOrder(alerted, order.id, hoursLater(15 * 24 + 1));
    expect(orderOf(refunded, order.id).status).toBe("cancelada");
    expect(refunded.movements.find((item) => item.type === "devolucion")?.amount).toBe(176000);
    expect(refunded.reservations.filter((item) => item.orderId === order.id)).toHaveLength(0);
  });
});

describe("Cancelación por el grupo", () => {
  const { data, order } = confirmed(); // jornada: 20/12 a las 9
  const start = new Date("2026-12-20T09:00:00-03:00").getTime();
  const before = (hours: number) => new Date(start - hours * 3_600_000);
  it("con más de 7 días se devuelve el 100 % de la seña", () => {
    expect(getCancellationRefund(order, data.movements, before(7 * 24 + 1))).toEqual({ rate: 1, amount: 176000 });
  });
  it("entre 7 y 2 días se devuelve el 50 %", () => {
    expect(getCancellationRefund(order, data.movements, before(7 * 24))).toEqual({ rate: 0.5, amount: 88000 });
    expect(getCancellationRefund(order, data.movements, before(48))).toEqual({ rate: 0.5, amount: 88000 });
  });
  it("con menos de 48 horas no se devuelve", () => {
    expect(getCancellationRefund(order, data.movements, before(47))).toEqual({ rate: 0, amount: 0 });
  });
  it("cancelar libera el equipo y la cuadrilla y deja la devolución en el libro", () => {
    const cancelled = cancelOrder(data, order.id, before(100));
    expect(orderOf(cancelled, order.id).status).toBe("cancelada");
    expect(cancelled.movements.find((item) => item.type === "devolucion")?.amount).toBe(88000);
    expect(cancelled.reservations).toHaveLength(0);
    expect(cancelled.assignments).toHaveLength(0);
    expect(cancelled.movements.filter((item) => item.type === "cobro")).toHaveLength(1);
  });
});

/** Jornada de 8 integrantes y 2 bloques, ya realizada: 2 profes y 1 guardavidas con 2 horas reales cada uno. */
function finishedDay(base = world(), date = "2026-12-20") {
  const { data, order } = confirmed({ participants: 8, requestedDate: date }, base);
  let next = addMember(data, { orderId: order.id, fullName: "Uno", age: 13, weightKg: 60, wetsuitSize: "M", experience: "Primera vez", medicalNotes: "" }, NOW);
  next = addMember(next, { orderId: order.id, fullName: "Dos", age: 13, weightKg: 60, wetsuitSize: "M", experience: "Primera vez", medicalNotes: "" }, NOW);
  const after = new Date(`${date}T13:00:00-03:00`);
  return { data: next, order, after };
}
function loadClose(data: OperationsData, orderId: string) {
  let next = data;
  for (const [index, member] of data.members.filter((item) => item.orderId === orderId).entries()) next = setAttendance(next, member.id, index === 0);
  for (const assignment of data.assignments.filter((item) => item.orderId === orderId)) next = saveCrewHours(next, assignment.id, 2);
  return confirmReturn(next, orderId);
}

describe("Cierre de jornada y facturación interna", () => {
  it("no cierra sin presentes, horas reales y control de devolución", () => {
    const { data, order, after } = finishedDay();
    expect(() => closeOrder(data, order.id, after)).toThrow("horas reales");
  });
  it("al cerrar imputa a la disciplina el costo de cuadrilla por horas reales y el desgaste de $1.500 por tabla y $1.000 por traje usados", () => {
    const { data, order, after } = finishedDay();
    const closed = closeOrder(loadClose(data, order.id), order.id, after);
    const internal = closed.movements.filter((item) => item.direction === "interno");
    expect(internal.find((item) => item.type === "costo_cuadrilla")).toMatchObject({ amount: 112000, activity: "Surf en grupo" });
    // un solo presente: 1 tabla y 1 traje usados
    expect(internal.find((item) => item.type === "desgaste")).toMatchObject({ amount: 2500, activity: "Surf en grupo" });
    expect(orderOf(closed, order.id).status).toBe("cerrada");
  });
  it("un daño deja la tabla o el traje «En reparación» hasta que se repara", () => {
    const { data, order } = finishedDay();
    const itemId = data.reservations.find((item) => item.orderId === order.id)!.itemId;
    const damaged = reportDamage(data, { itemId, orderId: order.id, description: "Quilla rota", repairCost: 18000 }, NOW);
    expect(damaged.inventory.find((item) => item.id === itemId)?.status).toBe("en_reparacion");
    const other = confirmed({ participants: 8, requestedDate: "2026-12-27" }, damaged);
    expect(other.data.reservations.filter((item) => item.orderId === other.order.id).map((item) => item.itemId)).not.toContain(itemId);
    const repaired = repairDamage(damaged, damaged.damages[0]!.id, NOW);
    expect(repaired.inventory.find((item) => item.id === itemId)?.status).toBe("disponible");
  });
});

describe("Liquidación del profe", () => {
  function closedDay() {
    const { data, order, after } = finishedDay();
    return { data: closeOrder(loadClose(data, order.id), order.id, after), order, after };
  }
  it("se arma por quincena", () => {
    expect(fortnightOf("2026-12-15")).toBe("2026-12-1");
    expect(fortnightOf("2026-12-16")).toBe("2026-12-2");
  });
  it("junta las horas de órdenes y de clases individuales", () => {
    const first = closedDay();
    const single = createIndividualClass(first.data, { studentName: "Alumno 1", activity: "Surf en grupo", date: "2026-12-21", shift: "Tarde", age: 30, weightKg: 62, wetsuitSize: "M" }, first.after);
    let next = setAttendance(single.data, single.data.members.find((item) => item.orderId === single.orderId)!.id, true);
    next = confirmReturn(saveCrewHours(next, next.assignments.find((item) => item.orderId === single.orderId)!.id, 1), single.orderId);
    next = closeOrder(next, single.orderId, new Date("2026-12-21T18:00:00-03:00"));
    const draft = getDraftSettlements(next).find((item) => item.crewMemberId === "p1");
    expect(draft).toMatchObject({ period: "2026-12-2", hours: 3, amount: 54000 });
    expect(draft?.lines.map((line) => line.label)).toEqual(["Surf en grupo", "Clase individual"]);
  });
  it("pasa de borrador a emitida y de emitida a pagada", () => {
    const { data, after } = closedDay();
    const issued = issueSettlement(data, "p1", "2026-12-2", after);
    expect(issued.settlements[0]).toMatchObject({ status: "emitida", total: 36000 });
    expect(() => paySettlement(data, "inexistente", "Transferencia", after)).toThrow();
    const paid = paySettlement(issued, issued.settlements[0]!.id, "Transferencia", after);
    expect(paid.settlements[0]?.status).toBe("pagada");
    expect(paid.movements.find((item) => item.type === "liquidacion")?.amount).toBe(36000);
    expect(() => paySettlement(paid, paid.settlements[0]!.id, "Transferencia", after)).toThrow("emitida");
  });
  it("una emitida no se edita: se corrige con un ajuste en la siguiente", () => {
    const { data, order, after } = closedDay();
    const issued = issueSettlement(data, "p1", "2026-12-2", after);
    const assignment = issued.assignments.find((item) => item.orderId === order.id && item.crewMemberId === "p1")!;
    expect(() => saveCrewHours(issued, assignment.id, 3)).toThrow("ajuste");
    const adjusted = addSettlementAdjustment(issued, issued.settlements[0]!.id, 10000, "Faltó una hora", after);
    expect(adjusted.settlements[0]?.total).toBe(36000);
    expect(getDraftSettlements(adjusted).find((item) => item.crewMemberId === "p1")).toMatchObject({ period: "2027-01-1", adjustmentTotal: 10000, total: 10000 });
  });
});

describe("Estados que dependen de la hora", () => {
  it("la orden pasa a En curso durante el turno y a Realizada cuando termina", () => {
    const { order } = confirmed(); // 20/12 a la mañana: de 9 a 12
    expect(getOrderStatus(order, new Date("2026-12-20T08:59:00-03:00"))).toBe("confirmada");
    expect(getOrderStatus(order, new Date("2026-12-20T10:00:00-03:00"))).toBe("en_curso");
    expect(getOrderStatus(order, new Date("2026-12-20T12:00:00-03:00"))).toBe("realizada");
  });
});

describe("Caso de aceptación: colegio de 26 un sábado a la mañana", () => {
  const saturday = "2026-12-19";
  const catalog = () =>
    world({
      inventory: [...items("Tabla", "7 pies", 12, "T7"), ...items("Tabla", "8 pies", 60, "T8"), ...items("Tabla", "9 pies", 14, "T9"), ...items("Traje", "M", 28, "TM"), ...items("Traje", "L", 40, "TL")],
      crew: "ABCDEFGHIJKLMNOPQR".split("").map((letter, index) => crewMember(`Profe ${letter}`, index % 3 === 0 ? ["surf", "guardavidas"] : ["surf"])),
    });
  const member = (index: number, wetsuitSize: string) => ({ fullName: `Integrante ${index + 1}`, age: 14, weightKg: 60, wetsuitSize, experience: "Primera vez" as const, medicalNotes: "" });
  function scenario() {
    // Ya hay una orden de 14 (9 en talle M) y dos clases individuales en talle M.
    const existing = confirmed({ requestedDate: saturday, participants: 14, blocks: 1 }, catalog());
    let data = existing.data;
    for (let index = 0; index < 14; index += 1) data = addMember(data, { orderId: existing.order.id, ...member(index, index < 9 ? "M" : "L") }, NOW);
    for (const name of ["Alumno 1", "Alumno 2"]) data = createIndividualClass(data, { studentName: name, activity: "Surf en grupo", date: saturday, shift: "Mañana", age: 30, weightKg: 70, wetsuitSize: "M" }, NOW).data;
    // El colegio carga sus 26 integrantes (20 en talle M) y registra la seña.
    const created = createProposal(data, { ...request, requestedDate: saturday, participants: 26, blocks: 1 }, NOW);
    data = created.data;
    for (let index = 0; index < 26; index += 1) data = addMember(data, { proposalId: created.proposalId, ...member(index, index < 20 ? "M" : "L") }, NOW);
    data = approveProposal(sendBudget(data, created.proposalId, NOW), created.proposalId, NOW);
    const result = registerDeposit(data, created.proposalId, { method: "Transferencia" }, NOW);
    return { data: result.data, order: orderOf(result.data, result.orderId) };
  }
  it("calcula 5 profes y 2 guardavidas", () => {
    expect(getCrewRequirements(26, "Surf en grupo")).toEqual({ instructors: 5, lifeguards: 2 });
  });
  it("detecta que faltan 3 trajes talle M y deja la orden «Confirmada con faltantes»", () => {
    const { data, order } = scenario();
    expect(getOrderShortages(order, data)).toContain("Faltan 3 trajes talle M");
    expect(order.status).toBe("confirmada_faltantes");
  });
  it("coordinación resuelve los trajes cambiando a talle L", () => {
    const { data, order } = scenario();
    expect(data.reservations.filter((item) => item.orderId === order.id)).toHaveLength(0);
    expect(data.assignments.filter((item) => item.orderId === order.id)).toHaveLength(0);
    let next = data;
    const toResolve = data.members.filter((candidate) => candidate.orderId === order.id && candidate.wetsuitSize === "M").slice(-3);
    for (const item of toResolve) next = updateMemberSize(next, item.id, "L", NOW);
    expect(getOrderShortages(orderOf(next, order.id), next)).toEqual([]);
    expect(next.reservations.filter((item) => item.orderId === order.id)).toHaveLength(52);
    expect(next.assignments.filter((item) => item.orderId === order.id)).toHaveLength(7);
  });
  it("o mueve el turno a uno con cupo, y ahí libera lo que tenía", () => {
    const { data, order } = scenario();
    const moved = rescheduleOrder(data, order.id, saturday, "Tarde", NOW);
    expect(orderOf(moved, order.id)).toMatchObject({ status: "reprogramada", shift: "Tarde", rescheduleCount: 0 });
    expect(moved.reservations.filter((item) => item.orderId === order.id && item.shift === "Mañana")).toHaveLength(0);
  });
  it("si el turno se marca no apto pasa a alerta, conserva la seña y no genera facturación interna", () => {
    const { data, order } = scenario();
    const alerted = setSeaReport(data, { date: saturday, shift: "Mañana", status: "no_apto", notes: "" }, NOW);
    expect(orderOf(alerted, order.id).status).toBe("en_alerta");
    expect(alerted.movements.filter((item) => item.orderId === order.id).map((item) => item.type)).toEqual(["cobro"]);
    const moved = rescheduleOrder(alerted, order.id, "2026-12-26", "Mañana", NOW);
    expect(moved.reservations.filter((item) => item.orderId === order.id && item.date === saturday)).toHaveLength(0);
    expect(moved.assignments.filter((item) => item.orderId === order.id && item.date === saturday)).toHaveLength(0);
    expect(moved.movements.filter((item) => item.direction === "interno")).toHaveLength(0);
  });
});

describe("Bitácora de comandos y cambios propuestos", () => {
  const coordination = { id: "u1", name: "Coordinación" };
  const responsible = { id: "u2", name: "Responsable" };
  it("los comandos aplicados llevan revisiones consecutivas y el rechazado no deja evento", () => {
    let data = recordCommand(world(), { id: "c1", type: "create_proposal", label: "Solicitud", targetId: null }, coordination, { event: "SolicitudRegistrada" }, NOW);
    data = recordCommand(data, { id: "c2", type: "reschedule_order", label: "Mover turno", targetId: null }, coordination, { reason: "Sin cupo" }, NOW);
    data = recordCommand(data, { id: "c3", type: "register_deposit", label: "Seña", targetId: null }, coordination, { event: "SeñaRegistrada" }, NOW);
    const byId = (id: string) => data.commands.find((item) => item.id === id);
    expect([byId("c1")?.revision, byId("c3")?.revision]).toEqual([1, 2]);
    expect(byId("c2")).toMatchObject({ status: "rechazado", revision: null, event: null, reason: "Sin cupo" });
  });
  it("un comando con el mismo id no se registra dos veces", () => {
    const once = recordCommand(world(), { id: "c1", type: "x", label: "x", targetId: null }, coordination, { event: "E" }, NOW);
    expect(recordCommand(once, { id: "c1", type: "x", label: "x", targetId: null }, coordination, { event: "E" }, NOW).commands).toHaveLength(1);
  });
  it("el mismo id y datos devuelve el mismo resultado sin otro efecto; otros datos se rechazan sin escrituras", () => {
    let calls = 0;
    const input = { id: "cmd-idempotente", type: "register_deposit", label: "Seña", targetId: null, event: "SeñaRegistrada", payload: { p_proposal_id: "p1", p_method: "Efectivo" } };
    const operation = (current: OperationsData) => {
      calls += 1;
      return { data: { ...current, groups: [...current.groups, { ...current.groups[0]!, id: `g-${calls}` }] }, result: "orden-123" };
    };
    const first = executeCommand(world(), input, coordination, NOW, operation);
    const replay = executeCommand(first.data, input, coordination, NOW, operation);
    expect(replay.result).toBe("orden-123");
    expect(replay.data).toBe(first.data);
    expect(calls).toBe(1);
    expect(replay.data.commands).toHaveLength(1);
    expect(() => executeCommand(first.data, { ...input, payload: { ...input.payload, p_method: "Transferencia" } }, coordination, NOW, operation)).toThrow("otros datos");
    expect(calls).toBe(1);
    expect(first.data.groups).toHaveLength(2);
  });
  it("una revisión desactualizada conserva íntegro el estado y explica la condición", () => {
    const { data, order } = confirmed({ participants: 8, blocks: 1 });
    const proposed = proposeChange(data, { kind: "mover_turno", orderId: order.id, date: "2026-12-22", shift: "Tarde", reason: "Cambio de horario" }, responsible, NOW);
    const changeId = proposed.changeProposals[0]!.id;
    expect(() => reviewChange(proposed, changeId, true, "", coordination, NOW, 0)).toThrow("revisión está desactualizada");
    expect(proposed.orders).toEqual(data.orders);
    expect(proposed.reservations).toEqual(data.reservations);
    expect(proposed.changeProposals[0]).toMatchObject({ status: "pendiente", revision: 1 });
  });
  it("quien propone un cambio no lo revisa, y aprobarlo lo aplica", () => {
    const { data, order } = confirmed({ participants: 8, blocks: 1 });
    const listed = addMember(data, { orderId: order.id, fullName: "Integrante 1", age: 13, weightKg: 60, wetsuitSize: "M", experience: "Primera vez", medicalNotes: "" }, NOW);
    const memberId = listed.members[0]!.id;
    const proposed = proposeChange(listed, { kind: "cambiar_talle", orderId: order.id, memberId, wetsuitSize: "S", reason: "Le queda grande" }, responsible, NOW);
    const changeId = proposed.changeProposals[0]!.id;
    expect(proposed.members[0]?.wetsuitSize).toBe("M");
    expect(() => reviewChange(proposed, changeId, true, "", responsible, NOW)).toThrow("no puede revisarlo");
    const approved = reviewChange(proposed, changeId, true, "", coordination, NOW);
    expect(approved.members[0]?.wetsuitSize).toBe("S");
    expect(approved.changeProposals[0]).toMatchObject({ status: "aprobada", reviewedBy: "u1" });
    const rejected = reviewChange(proposed, changeId, false, "No hay talle S libre", coordination, NOW);
    expect(rejected.members[0]?.wetsuitSize).toBe("M");
    expect(rejected.reservations).toEqual(proposed.reservations);
  });
});

describe("Quién carga una solicitud", () => {
  const own = { responsibleId: "r1" };
  it("el responsable carga la solicitud de su propio grupo, no la de otro", () => {
    expect(getRequestBlocker({ id: "r1", role: "responsable" }, own)).toBeNull();
    expect(getRequestBlocker({ id: "r2", role: "responsable" }, own)).toContain("tu propio grupo");
  });
  it("las nuevas versiones las emite coordinación", () => {
    expect(getRequestBlocker({ id: "r1", role: "responsable" }, own, true)).toContain("coordinación");
    expect(getRequestBlocker({ id: "c1", role: "coordinacion" }, own, true)).toBeNull();
  });
  it("profes y encargado de equipo no cargan solicitudes", () => {
    expect(getRequestBlocker({ id: "p1", role: "profe" }, own)).toContain("rol");
  });
});
