import { getBalance, getDepositBlocker, getProposalStatus } from "@/lib/business";
import type { OperationsData } from "@/types";

/**
 * Pago en línea en modo de prueba.
 * No cobra, no guarda claves ni tarjetas y nunca escribe movimientos:
 * la seña y los cobros reales los sigue registrando coordinación a mano.
 */
export const TEST_CARD_APPROVED = "4242424242424242";
export const TEST_CARD_DECLINED = "4000000000000002";
export const TEST_PAYMENTS_KEY = "sudestada-pagos-prueba-v1";

export type PayableKind = "sena" | "saldo";

export interface Payable {
  kind: PayableKind;
  /** Código de la solicitud o de la orden. */
  reference: string;
  targetId: string;
  groupName: string;
  concept: string;
  amount: number;
  /** Motivo, con qué hacer, cuando hoy no hay nada para pagar. */
  blocker: string | null;
}

export interface TestPaymentAttempt {
  id: string;
  kind: PayableKind;
  reference: string;
  targetId: string;
  amount: number;
  result: "aprobado" | "rechazado";
  /** Solo los últimos cuatro dígitos de la tarjeta de prueba. */
  last4: string;
  createdAt: string;
}

export type PayTarget = { proposalId: string } | { orderId: string };

/** Qué se puede pagar hoy: la seña del 40 % de un presupuesto aprobado o el saldo de una orden. */
export function getPayable(data: OperationsData, target: PayTarget, now: Date): Payable | null {
  if ("proposalId" in target) {
    const proposal = data.proposals.find((item) => item.id === target.proposalId);
    if (!proposal) return null;
    const group = data.groups.find((item) => item.id === proposal.groupId);
    const status = getProposalStatus(proposal, now);
    let blocker: string | null = null;
    if (status === "confirmada") blocker = "La seña de esta jornada ya está registrada. Mirá el saldo en la orden.";
    else if (status === "vencida") blocker = "El presupuesto venció. Pedinos una nueva versión y pagás la seña de esa.";
    else if (status !== "aprobada_sin_sena") blocker = "Primero aprobá el presupuesto; después podés pagar la seña.";
    else if (getDepositBlocker(proposal, data.proposals, now)) blocker = "Esta versión ya no admite seña. Abrí la última versión del presupuesto.";
    return {
      kind: "sena",
      reference: proposal.code,
      targetId: proposal.id,
      groupName: group?.name ?? "Grupo",
      concept: `Seña del 40 % · ${proposal.activity}`,
      amount: proposal.depositAmount,
      blocker,
    };
  }
  const order = data.orders.find((item) => item.id === target.orderId);
  if (!order) return null;
  const group = data.groups.find((item) => item.id === order.groupId);
  const amount = getBalance(order, data.movements);
  let blocker: string | null = null;
  if (order.status === "cancelada") blocker = "La jornada está cancelada: no queda nada para pagar.";
  else if (amount <= 0) blocker = "Esta jornada no tiene saldo pendiente. ¡Ya está todo al día!";
  return {
    kind: "saldo",
    reference: order.code,
    targetId: order.id,
    groupName: group?.name ?? order.studentName ?? "Jornada",
    concept: `Saldo de la jornada · ${order.activity}`,
    amount,
    blocker,
  };
}

export interface TestCardInput {
  number: string;
  expiry: string;
  cvc: string;
}

export type TestCardCheck =
  | { ok: true; result: "aprobado" | "rechazado"; last4: string }
  | { ok: false; error: string };

/** Solo acepta las dos tarjetas de prueba, así nadie carga una tarjeta real. */
export function checkTestCard(input: TestCardInput, now: Date): TestCardCheck {
  const digits = input.number.replace(/\D/g, "");
  if (digits !== TEST_CARD_APPROVED && digits !== TEST_CARD_DECLINED) {
    return { ok: false, error: "En modo de prueba solo sirven las tarjetas de prueba. Usá 4242 4242 4242 4242 y no cargues una tarjeta real." };
  }
  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(input.expiry.trim());
  const month = Number(match?.[1] ?? 0);
  const year = 2000 + Number(match?.[2] ?? 0);
  if (!match || month < 1 || month > 12) {
    return { ok: false, error: "Escribí el vencimiento como mes y año, por ejemplo 12/30." };
  }
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
    return { ok: false, error: "Ese vencimiento ya pasó. Probá con una fecha futura, por ejemplo 12/30." };
  }
  if (!/^\d{3}$/.test(input.cvc.trim())) {
    return { ok: false, error: "El código de seguridad son 3 números. Para la prueba sirve cualquiera, por ejemplo 123." };
  }
  return { ok: true, result: digits === TEST_CARD_APPROVED ? "aprobado" : "rechazado", last4: digits.slice(-4) };
}

/** Arma el intento de prueba. No toca órdenes, reservas ni movimientos. */
export function buildTestAttempt(payable: Payable, card: TestCardInput, now: Date): { attempt: TestPaymentAttempt } | { error: string } {
  if (payable.blocker) return { error: payable.blocker };
  const check = checkTestCard(card, now);
  if (!check.ok) return { error: check.error };
  return {
    attempt: {
      id: `PRUEBA-${now.getTime().toString(36).toUpperCase()}`,
      kind: payable.kind,
      reference: payable.reference,
      targetId: payable.targetId,
      amount: payable.amount,
      result: check.result,
      last4: check.last4,
      createdAt: now.toISOString(),
    },
  };
}

export function loadTestAttempts(): TestPaymentAttempt[] {
  try {
    const saved = window.localStorage.getItem(TEST_PAYMENTS_KEY);
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? (parsed as TestPaymentAttempt[]) : [];
  } catch {
    return [];
  }
}

export function saveTestAttempts(attempts: TestPaymentAttempt[]) {
  window.localStorage.setItem(TEST_PAYMENTS_KEY, JSON.stringify(attempts.slice(0, 50)));
}
