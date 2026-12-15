import { describe, expect, it } from "vitest";
import { allocateResources, calculateBudget, getBalance, getCrewRequirements, hasOpenWaterQualifiedCrew } from "@/lib/business";
import type { CrewMember, InventoryItem, Order } from "@/types";

describe("Reglas de cuadrilla de Sudestada", () => {
  it("Surf en grupo asigna 1 profe cada 6 integrantes", () => {
    expect(getCrewRequirements(12, "Surf en grupo").instructors).toBe(2);
  });
  it("Surf en familia asigna 1 profe cada 4 integrantes", () => {
    expect(getCrewRequirements(12, "Surf en familia").instructors).toBe(3);
  });
  it("Peque Surf asigna 1 profe cada 2 integrantes", () => {
    expect(getCrewRequirements(12, "Peque Surf").instructors).toBe(6);
  });
  it("SUP asigna 1 profe cada 4 integrantes", () => {
    expect(getCrewRequirements(12, "SUP").instructors).toBe(3);
  });
  it("Aguas abiertas asigna 1 profe cada 3 integrantes", () => {
    expect(getCrewRequirements(12, "Aguas abiertas").instructors).toBe(4);
  });
  it("toda orden tiene guardavidas y suma uno por cada 20 integrantes", () => {
    expect(getCrewRequirements(1, "Surf en grupo").lifeguards).toBe(1);
    expect(getCrewRequirements(20, "Surf en grupo").lifeguards).toBe(1);
    expect(getCrewRequirements(21, "Surf en grupo").lifeguards).toBe(2);
    expect(getCrewRequirements(41, "Surf en grupo").lifeguards).toBe(3);
  });
  it("Aguas abiertas rechaza profes sin natación o guardavidas", () => {
    const crew: CrewMember[] = [
      { id: "c1", profileId: null, fullName: "Profe Surf", phone: "", role: "profe", specialties: ["surf"], dayRate: 100, active: true },
      { id: "c2", profileId: null, fullName: "Profe Natación", phone: "", role: "profe", specialties: ["surf", "natación"], dayRate: 100, active: true },
    ];
    expect(hasOpenWaterQualifiedCrew("Aguas abiertas", "o1", [{ id: "a1", orderId: "o1", crewMemberId: "c1", role: "profe", amount: 100, settled: false }], crew)).toBe(false);
    expect(hasOpenWaterQualifiedCrew("Aguas abiertas", "o1", [{ id: "a2", orderId: "o1", crewMemberId: "c2", role: "profe", amount: 100, settled: false }], crew)).toBe(true);
  });
});

describe("Presupuesto y saldo", () => {
  it("dos bloques de Surf en grupo para 10 personas cuestan 300000 ARS", () => {
    expect(calculateBudget(10, "Surf en grupo", 2)).toEqual({ unitPrice: 30000, total: 300000 });
  });
  it("el saldo descuenta únicamente los cobros registrados", () => {
    const order = { id: "o1", total: 720000 } as Order;
    expect(getBalance(order, [
      { id: "m1", orderId: "o1", type: "cobro", concept: "Seña", amount: 360000, direction: "entrada", method: "Transferencia", date: "2026-12-08", createdAt: "" },
      { id: "m2", orderId: "o1", type: "factura", concept: "Factura", amount: 720000, direction: "informativo", method: "Interno", date: "2026-12-08", createdAt: "" },
    ])).toBe(360000);
  });
  it("un ajuste a favor del grupo reduce el saldo sin borrar movimientos", () => {
    const order = { id: "o1", total: 100000 } as Order;
    expect(getBalance(order, [
      { id: "m1", orderId: "o1", type: "cobro", concept: "Cobro", amount: 60000, direction: "entrada", method: "Efectivo", date: "2026-12-08", createdAt: "" },
      { id: "m2", orderId: "o1", type: "ajuste", concept: "Nota de crédito", amount: 10000, direction: "entrada", method: "Interno", date: "2026-12-09", createdAt: "" },
    ])).toBe(30000);
  });
});

describe("Recursos finitos por turno", () => {
  const baseOrder: Order = {
    id: "o1", code: "JOR-1", proposalId: "p1", groupId: "g1", activity: "Surf en grupo", date: "2026-12-15", shift: "Mañana", startTime: "09:00", endTime: "10:00", participants: 1, blocks: 1, status: "confirmada", seaStatus: "apto", seaNotes: "", meetingPoint: "", total: 20000, createdAt: "",
  };
  const inventory: InventoryItem[] = [
    { id: "tab-1", assetCode: "TAB-1", name: "Tabla", category: "Tabla", size: "8", status: "disponible", condition: "Bueno", purchaseDate: "" },
    { id: "tra-1", assetCode: "TRA-1", name: "Traje", category: "Traje", size: "M", status: "disponible", condition: "Bueno", purchaseDate: "" },
  ];
  const crew: CrewMember[] = [
    { id: "c1", profileId: null, fullName: "Profe", phone: "", role: "profe", specialties: ["surf"], dayRate: 100, active: true },
    { id: "c2", profileId: null, fullName: "Guarda", phone: "", role: "guardavida", specialties: ["guardavidas"], dayRate: 100, active: true },
  ];

  it("no repite tabla, traje ni cuadrilla en el mismo turno", () => {
    const second = { ...baseOrder, id: "o2", code: "JOR-2" };
    const first = allocateResources(baseOrder, { orders: [baseOrder, second], inventory, reservations: [], crew, assignments: [] });
    const secondResult = allocateResources(second, { orders: [baseOrder, second], inventory, reservations: first.reservations, crew, assignments: first.assignments });
    expect(first.shortages).toEqual([]);
    expect(secondResult.reservations).toHaveLength(0);
    expect(secondResult.assignments).toHaveLength(0);
    expect(secondResult.shortages).toHaveLength(4);
  });
});
