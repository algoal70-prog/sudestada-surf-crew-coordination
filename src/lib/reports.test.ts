import { describe, expect, it } from "vitest";
import { buildMarginReport, marginReportCsv } from "@/lib/reports";
import type { Group, Movement, Order } from "@/types";

const group: Group = { id: "g1", name: "Colegio", kind: "Colegio", contactName: "", email: "", phone: "", responsibleId: "r1", ageRange: "", notes: "" };
function order(id: string, date: string, total: number): Order {
  return {
    id, code: `JOR-${id}`, kind: "grupo", proposalId: null, groupId: "g1", studentName: null,
    activity: "Surf en grupo", date, shift: "Mañana", startTime: "09:00", endTime: "09:50", participants: 8,
    blocks: 1, extraLifeguards: 0, snack: false, unitPrice: 22000, total, depositAmount: total * 0.4,
    status: "cerrada", rescheduleCount: 0, originalDate: null, alertSince: null, returnChecked: true,
    closedAt: `${date}T15:00:00.000Z`, cancelledAt: null, meetingPoint: "Puesto Sudestada", createdAt: `${date}T12:00:00.000Z`,
  };
}
function movement(id: string, orderId: string, type: Movement["type"], amount: number): Movement {
  return {
    id, orderId, type, concept: type, amount, direction: type === "cobro" ? "entrada" : "interno", method: "Interno",
    activity: "Surf en grupo", recipientId: null, settlementId: null, date: "2026-12-10", createdAt: "2026-12-10T12:00:00.000Z",
  };
}

describe("Informe de margen", () => {
  const orders = [order("1", "2026-12-10", 176000), order("2", "2026-12-20", 200000)];
  const movements = [
    movement("c1", "1", "cobro", 176000), movement("p1", "1", "costo_cuadrilla", 56000), movement("d1", "1", "desgaste", 20000),
    movement("c2", "2", "cobro", 80000), movement("p2", "2", "costo_cuadrilla", 60000), movement("d2", "2", "desgaste", 10000),
  ];

  it("calcula cobrado menos facturación interna de cada orden del período", () => {
    const all = buildMarginReport({ orders, groups: [group], movements });
    expect(all.map((row) => row.margin)).toEqual([100000, 10000]);
    expect(all[0]).toMatchObject({ charged: 176000, internal: 76000, period: "2026-12-1" });
    const firstFortnight = buildMarginReport({ orders, groups: [group], movements }, "2026-12-1");
    expect(firstFortnight).toHaveLength(1);
    expect(firstFortnight[0]?.orderId).toBe("1");
  });

  it("el CSV contiene exactamente las mismas filas filtradas y sus totales de origen", () => {
    const rows = buildMarginReport({ orders, groups: [group], movements }, "2026-12-2");
    const csv = marginReportCsv(rows);
    expect(csv.trim().split("\n")).toHaveLength(2);
    expect(csv).toContain('JOR-2');
    expect(csv).toContain('"80000","60000","10000","70000","10000"');
    expect(csv).not.toContain('JOR-1');
  });

  it("sin órdenes cerradas no inventa filas ni un porcentaje de margen", () => {
    const rows = buildMarginReport({ orders: [], groups: [group], movements: [] });
    expect(rows).toEqual([]);
    expect(marginReportCsv(rows).trim().split("\n")).toHaveLength(1);
  });
});
