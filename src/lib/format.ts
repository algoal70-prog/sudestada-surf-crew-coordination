import type { ItemDisplayStatus, MovementType, Order, OrderDisplayStatus, ProposalStatus, Role, SeaStatus } from "@/types";

export const currency = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00-03:00`);
  return new Intl.DateTimeFormat("es-AR", options ?? {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(date);
}

export const roleLabels: Record<Role, string> = {
  coordinacion: "Coordinación",
  responsable: "Responsable de grupo",
  profe: "Profe",
  equipo: "Encargado de equipo",
};

export const proposalStatusLabels: Record<ProposalStatus, string> = {
  solicitud: "Solicitud",
  presupuestada: "Presupuestada",
  cambios_pedidos: "Cambios pedidos",
  aprobada_sin_sena: "Aprobada sin seña",
  confirmada: "Confirmada",
  reemplazada: "Versión anterior",
  vencida: "Vencida",
};

export const orderStatusLabels: Record<OrderDisplayStatus, string> = {
  confirmada: "Confirmada",
  confirmada_faltantes: "Confirmada con faltantes",
  en_alerta: "En alerta",
  reprogramada: "Reprogramada",
  en_curso: "En curso",
  realizada: "Realizada",
  cerrada: "Cerrada",
  cancelada: "Cancelada",
};

export const itemStatusLabels: Record<ItemDisplayStatus, string> = {
  secando: "Secándose",
  disponible: "Disponible",
  reservado: "Reservado",
  en_uso: "En uso",
  en_reparacion: "En reparación",
  baja: "Baja",
};

export const seaStatusLabels: Record<SeaStatus, string> = {
  pendiente: "Mar sin evaluar",
  apto: "Mar apto",
  restringido: "Apto con restricciones",
  no_apto: "Mar no apto",
};

export const movementTypeLabels: Record<MovementType, string> = {
  cobro: "Cobro",
  devolucion: "Devolución",
  ajuste: "Ajuste",
  costo_cuadrilla: "Costo de cuadrilla",
  desgaste: "Desgaste de equipo",
  liquidacion: "Liquidación",
};

export function formatDateTime(value: string | Date) {
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(value));
}

/** Nombre visible de una orden: el grupo o, en una clase individual, quien la toma. */
export function orderTitle(order: Pick<Order, "kind" | "studentName" | "code">, group?: { name: string }) {
  return order.kind === "individual" ? (order.studentName ?? "Clase individual") : (group?.name ?? order.code);
}

export function orderActivity(order: Pick<Order, "kind" | "activity">) {
  if (order.kind !== "individual") return order.activity;
  return `Clase individual · ${order.activity === "Surf en grupo" ? "Surf" : order.activity}`;
}

export function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
