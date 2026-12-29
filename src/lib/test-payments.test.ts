import { describe, expect, it } from "vitest";
import { createDemoData } from "@/data/demo";
import { getBalance } from "@/lib/business";
import { buildTestAttempt, checkTestCard, getPayable } from "@/lib/test-payments";
const now = new Date("2027-01-07T10:00:00-03:00");
const approved = { number: "4242 4242 4242 4242", expiry: "12/30", cvc: "123" };
const payable = { kind: "saldo" as const, reference: "OJ-PRUEBA", targetId: "orden-prueba", groupName: "Grupo de prueba", concept: "Saldo", amount: 100, blocker: null };
describe("Pagos solo de prueba", () => {
  it("aprobar una prueba no modifica movimientos, reservas ni órdenes", () => {
    const data = createDemoData(now);
    const before = JSON.stringify(data);
    const result = buildTestAttempt(payable, approved, now);
    expect(result).toHaveProperty("attempt.result", "aprobado");
    expect(JSON.stringify(data)).toBe(before);
  });
  it("no admite tarjetas reales ni números distintos de los dos de prueba", () => {
    expect(checkTestCard({ ...approved, number: "5555 5555 5555 4444" }, now)).toHaveProperty("ok", false);
  });
  it("permite simular el rechazo sin producir un cobro", () => {
    expect(buildTestAttempt(payable, { ...approved, number: "4000000000000002" }, now)).toHaveProperty("attempt.result", "rechazado");
  });
  it("solo arma un intento con últimos cuatro dígitos: nunca incluye tarjeta completa ni código", () => {
    const result = buildTestAttempt(payable, approved, now);
    if (!("attempt" in result)) throw new Error("Falta intento");
    expect(result.attempt.last4).toBe("4242");
    expect(Object.keys(result.attempt)).not.toContain("number");
    expect(Object.keys(result.attempt)).not.toContain("cvc");
    expect(Object.keys(result.attempt)).not.toContain("expiry");
  });
  it("rechaza tarjeta vencida y código inválido", () => {
    expect(checkTestCard({ ...approved, expiry: "01/26" }, now)).toHaveProperty("ok", false);
    expect(checkTestCard({ ...approved, cvc: "12" }, now)).toHaveProperty("ok", false);
  });
  it("la seña de prueba toma exactamente el 40 % de la propuesta aprobada", () => {
    const data = createDemoData(now);
    const proposal = data.proposals.find((item) => item.status === "aprobada_sin_sena");
    if (!proposal) throw new Error("Falta propuesta aprobada");
    const result = getPayable(data, { proposalId: proposal.id }, now);
    expect(result?.amount).toBe(proposal.total * 0.4);
    expect(result?.blocker).toBeNull();
  });
  it("el saldo de prueba usa el saldo efectivo y no el total original", () => {
    const data = createDemoData(now);
    const order = data.orders.find((item) => item.status !== "cancelada");
    if (!order) throw new Error("Falta orden");
    expect(getPayable(data, { orderId: order.id }, now)?.amount).toBe(getBalance(order, data.movements));
  });
  it("no permite pagar propuestas sin aprobar ni órdenes canceladas", () => {
    const data = createDemoData(now);
    const proposal = data.proposals[0];
    const order = data.orders[0];
    if (!proposal || !order) throw new Error("Falta semilla");
    data.proposals = [{ ...proposal, status: "solicitud" }];
    data.orders = [{ ...order, status: "cancelada" }];
    const request = getPayable(data, { proposalId: proposal.id }, now);
    const cancelled = getPayable(data, { orderId: order.id }, now);
    expect(request?.blocker).toBeTruthy();
    expect(cancelled?.blocker).toBeTruthy();
    expect(buildTestAttempt({ ...payable, blocker: "Cancelada" }, approved, now)).toEqual({ error: "Cancelada" });
  });
});
