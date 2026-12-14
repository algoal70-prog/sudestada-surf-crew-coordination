import type { OrderStatus, ProposalStatus, Role, SeaStatus } from "@/types";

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
  consulta: "Consulta",
  cotizada: "Cotizada",
  aceptada: "Aceptada",
  convertida: "Convertida",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  borrador: "Borrador",
  confirmada: "Confirmada",
  lista: "Lista para salir",
  realizada: "Realizada",
  rendida: "Rendida",
  liquidada: "Liquidada",
  suspendida: "Suspendida",
};

export const seaStatusLabels: Record<SeaStatus, string> = {
  pendiente: "Mar sin evaluar",
  apto: "Mar apto",
  restringido: "Mar restringido",
  suspendido: "Salida suspendida",
};

export function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}
