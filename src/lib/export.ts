import type { Group, Order, SeaStatus } from "@/types";
import { formatDate, orderActivity, orderTitle, seaStatusLabels } from "@/lib/format";

function icsDate(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

export function downloadOrderCalendar(order: Order, group?: Group) {
  const description = [
    `Actividad: ${orderActivity(order)}`,
    `Grupo: ${orderTitle(order, group)}`,
    `Participantes: ${order.participants}`,
    `Punto de encuentro: ${order.meetingPoint}`,
    "El estado del mar lo confirma coordinación antes de la salida.",
  ].join("\\n");
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sudestada Escuela de Surf//Jornadas//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${order.id}@sudestada.local`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART;TZID=America/Argentina/Buenos_Aires:${icsDate(order.date, order.startTime)}`,
    `DTEND;TZID=America/Argentina/Buenos_Aires:${icsDate(order.date, order.endTime)}`,
    `SUMMARY:${orderActivity(order)} — ${orderTitle(order, group)}`,
    `LOCATION:${order.meetingPoint}`,
    `DESCRIPTION:${description}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${order.code.toLowerCase()}-sudestada.ics`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function shareOrderByWhatsApp(order: Order, group: Group | undefined, sea: SeaStatus) {
  const text = [
    `*Sudestada Escuela de Surf — ${order.code}*`,
    `Hola ${group?.contactName ?? order.studentName ?? ""}, te compartimos los datos de la jornada:`,
    `📅 ${formatDate(order.date, { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" })}`,
    `⏰ ${order.startTime} a ${order.endTime} hs`,
    `🏄 ${orderActivity(order)} · ${order.participants} ${order.participants === 1 ? "integrante" : "integrantes"} · ${order.blocks} ${order.blocks === 1 ? "bloque" : "bloques"}`,
    `📍 ${order.meetingPoint}`,
    `🌊 ${seaStatusLabels[sea]}${order.status === "en_alerta" ? ". El mar no acompaña para esta jornada: elegí otra fecha y la reprogramamos sin costo." : ""}`,
    "Ante cualquier duda, respondé este mensaje.",
  ].join("\n");
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
}
