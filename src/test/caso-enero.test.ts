import { describe, expect, it } from "vitest";
import { createDemoData } from "@/data/demo";
import * as rules from "@/lib/business";
import type { OperationsData, Shift } from "@/types";

/**
 * Caso de ejemplo del dueño, de punta a punta, con las mismas reglas que usan las pantallas:
 * un jueves de enero entran tres consultas mientras hay clases individuales a la mañana y
 * la mitad de los trajes talle M no está disponible.
 */
function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Falta el registro esperado del caso");
  return value;
}

const at = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00-03:00`);
const THURSDAY = "2027-01-07";
const JOURNEY = "2027-01-12";
const ALTERNATIVE = "2027-01-14";
const MORNING: Shift = "Mañana";

function free(data: OperationsData, slot: { date: string; shift: Shift }, category: string, size: string, now: Date) {
  return data.inventory.filter((item) => item.category === category && item.size === size && rules.getItemStatus(item, data.reservations, now, slot) === "disponible").length;
}

describe("Caso de ejemplo: un jueves de enero", () => {
  const now = at(THURSDAY, 10);
  let data = createDemoData(now);
  const slot = { date: JOURNEY, shift: MORNING };

  // La mitad de los trajes talle M está secándose: no se pueden reservar.
  const mediums = data.inventory.filter((item) => item.category === "Traje" && item.size === "M");
  const drying = new Set(mediums.slice(0, mediums.length / 2).map((item) => item.id));
  for (const id of drying) data = rules.setItemDrying(data, id, true, now);

  // Los profes ya tienen las clases individuales de esa mañana.
  for (const student of ["Alumno 1", "Alumno 2"]) {
    data = rules.createIndividualClass(data, { studentName: student, activity: "Surf en grupo", date: JOURNEY, shift: MORNING, age: 30, weightKg: 70, wetsuitSize: "M" }, now).data;
  }

  let proposalId = "";
  let orderId = "";

  it("entran las tres consultas: colegio de 26, empresa de 14 y egresados para el sábado", () => {
    const school = rules.createProposal(data, { groupId: "g1", activity: "Surf en grupo", requestedDate: JOURNEY, shift: MORNING, participants: 26, blocks: 1, minAge: 16, maxAge: 17, notes: "Quinto año" }, now);
    const company = rules.createProposal(school.data, { groupId: "g3", activity: "Surf en grupo", requestedDate: ALTERNATIVE, shift: "Tarde", participants: 14, blocks: 1, minAge: 24, maxAge: 52, notes: "" }, now);
    const graduates = rules.createProposal(company.data, { groupId: "g6", activity: "Surf en grupo", requestedDate: "2027-01-09", shift: "Tarde", participants: 12, blocks: 1, minAge: 17, maxAge: 18, notes: "" }, now);
    data = graduates.data;
    proposalId = school.proposalId;
    expect(data.proposals.filter((item) => item.status === "solicitud" && new Set<string>([school.proposalId, company.proposalId, graduates.proposalId]).has(item.id))).toHaveLength(3);
  });

  it("coordinación presupuesta dos bloques de surf y el sistema calcula 5 profes y 2 guardavidas", () => {
    data = rules.sendBudget(data, proposalId, now);
    data = rules.requestChanges(data, proposalId, "Queremos dos bloques", now);
    const second = rules.createProposalVersion(data, proposalId, { groupId: "g1", activity: "Surf en grupo", requestedDate: JOURNEY, shift: MORNING, participants: 26, blocks: 2, minAge: 16, maxAge: 17, notes: "Quinto año" }, now);
    data = second.data;
    proposalId = second.proposalId;
    const proposal = required(data.proposals.find((item) => item.id === proposalId));
    expect(proposal.version).toBe(2);
    expect(proposal.total).toBe(26 * 2 * 22000);
    expect(rules.getCrewRequirements(26, "Surf en grupo")).toMatchObject({ instructors: 5, lifeguards: 2 });
  });

  it("muestra cuántas tablas y trajes de cada medida hay libres en ese turno", () => {
    // 28 trajes M: 14 secándose y 2 en las clases individuales.
    expect(free(data, slot, "Traje", "M", now)).toBe(12);
    expect(data.damages.some((damage) => drying.has(damage.itemId))).toBe(false);
    expect(data.inventory.filter((item) => item.status === "secando")).toHaveLength(14);
    // 18 tablas de 8 pies menos las 2 de las clases individuales.
    expect(free(data, slot, "Tabla", "8 pies", now)).toBe(16);
  });

  it("la profesora aprueba la versión 2 y con la seña la orden queda confirmada con equipo y cuadrilla", () => {
    const sizes: [number, string][] = [...Array(8).fill([52, "S"]), ...Array(10).fill([65, "M"]), ...Array(4).fill([74, "L"]), ...Array(4).fill([85, "L"])];
    sizes.forEach(([weightKg, wetsuitSize], index) => {
      data = rules.addMember(data, { proposalId, fullName: `Integrante ${index + 1}`, age: 17, weightKg, wetsuitSize, experience: "Primera vez", medicalNotes: "" }, now);
    });
    data = rules.approveProposal(data, proposalId, now);
    const result = rules.registerDeposit(data, proposalId, { method: "Transferencia" }, now);
    data = result.data;
    orderId = result.orderId;
    const order = required(data.orders.find((item) => item.id === orderId));
    expect(rules.getOrderShortages(order, data)).toEqual([]);
    expect(order.status).toBe("confirmada");
    expect(rules.getPaid(orderId, data.movements)).toBe(Math.round(26 * 2 * 22000 * 0.4));
    expect(data.reservations.filter((item) => item.orderId === orderId)).toHaveLength(52);
    const crew = data.assignments.filter((item) => item.orderId === orderId);
    expect(crew.filter((item) => item.role === "profe")).toHaveLength(5);
    const busy = data.assignments.filter((item) => item.orderId !== orderId && item.date === JOURNEY && item.shift === MORNING);
    expect(crew.some((item) => busy.some((assignment) => assignment.crewMemberId === item.crewMemberId))).toBe(false);
    expect(crew.every((assignment) => data.crew.some((member) => member.id === assignment.crewMemberId && member.profileId))).toBe(true);
    expect(crew.filter((item) => item.role === "guardavida")).toHaveLength(2);
  });

  it("el día anterior el turno se marca no apto por viento y la orden pasa a alerta sin perder la seña", () => {
    const eve = at("2027-01-11", 18);
    data = rules.setSeaReport(data, { date: JOURNEY, shift: MORNING, status: "no_apto", notes: "Viento fuerte del sudeste" }, eve);
    const order = required(data.orders.find((item) => item.id === orderId));
    expect(order.status).toBe("en_alerta");
    expect(rules.getPaid(orderId, data.movements)).toBe(457600);
  });

  it("el grupo elige la fecha alternativa y coordinación la confirma, con la seña intacta", () => {
    const eve = at("2027-01-11", 19);
    data = rules.proposeChange(data, { kind: "mover_turno", orderId, date: ALTERNATIVE, shift: MORNING, reason: "Elegimos el jueves" }, { id: "demo-responsable", name: "Responsable Colegio" }, eve);
    const change = required(data.changeProposals[0]);
    data = rules.reviewChange(data, change.id, true, "", { id: "demo-coordinacion", name: "Coordinación Demo" }, eve);
    const order = required(data.orders.find((item) => item.id === orderId));
    expect(order).toMatchObject({ date: ALTERNATIVE, shift: MORNING, status: "reprogramada", rescheduleCount: 1 });
    expect(rules.getPaid(orderId, data.movements)).toBe(457600);
    expect(data.reservations.filter((item) => item.orderId === orderId).every((item) => item.date === ALTERNATIVE)).toBe(true);
    expect(data.assignments.filter((item) => item.orderId === orderId)).toHaveLength(7);
  });

  it("después de la jornada cada profe carga sus horas, se registra un traje roto y la orden se cierra", () => {
    const after = at(ALTERNATIVE, 13);
    expect(rules.getOrderStatus(required(data.orders.find((item) => item.id === orderId)), after)).toBe("realizada");
    for (const member of data.members.filter((item) => item.orderId === orderId)) data = rules.setAttendance(data, member.id, true);
    for (const assignment of data.assignments.filter((item) => item.orderId === orderId)) data = rules.saveCrewHours(data, assignment.id, 2);
    const suit = required(data.reservations.map((item) => data.inventory.find((unit) => unit.id === item.itemId && item.orderId === orderId && unit.category === "Traje")).find(Boolean));
    data = rules.reportDamage(data, { itemId: suit.id, orderId, description: "Costura abierta en la rodilla", repairCost: 15000 }, after);
    data = rules.confirmReturn(data, orderId);
    data = rules.closeOrder(data, orderId, after);
    expect(required(data.orders.find((item) => item.id === orderId)).status).toBe("cerrada");
    expect(required(data.inventory.find((item) => item.id === suit.id)).status).toBe("en_reparacion");
  });

  it("la facturación interna queda imputada y las horas entran en la liquidación de la primera quincena de enero", () => {
    const internal = data.movements.filter((item) => item.orderId === orderId && item.direction === "interno");
    // 5 profes × 2 h × $18.000 + 2 guardavidas × 2 h × $20.000
    expect(required(internal.find((item) => item.type === "costo_cuadrilla")).amount).toBe(260000);
    // 26 tablas × $1.500 + 26 trajes × $1.000
    expect(required(internal.find((item) => item.type === "desgaste")).amount).toBe(65000);
    const period = rules.fortnightOf(ALTERNATIVE);
    const drafts = rules.getDraftSettlements(data).filter((item) => item.period === period && item.lines.some((line) => line.orderId === orderId));
    expect(drafts).toHaveLength(7);
    expect(drafts.every((draft) => required(draft.lines.find((line) => line.orderId === orderId)).hours === 2)).toBe(true);
  });
});
