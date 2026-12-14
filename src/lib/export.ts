import type { Group, Order } from "@/types";
import { formatDate } from "@/lib/format";

function icsDate(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

export function downloadOrderCalendar(order: Order, group?: Group) {
  const description = [
    `Actividad: ${order.activity}`,
    `Grupo: ${group?.name ?? "Sudestada"}`,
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
    `SUMMARY:${order.activity} — ${group?.name ?? order.code}`,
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

export function shareOrderByWhatsApp(order: Order, group?: Group) {
  const text = [
    `*Sudestada Escuela de Surf — ${order.code}*`,
    `Hola ${group?.contactName ?? ""}, te compartimos los datos de la jornada:`,
    `📅 ${formatDate(order.date, { weekday: "long", day: "numeric", month: "long", timeZone: "America/Argentina/Buenos_Aires" })}`,
    `⏰ ${order.startTime} a ${order.endTime} hs`,
    `🏄 ${order.activity} · ${order.participants} participantes`,
    `📍 ${order.meetingPoint}`,
    `🌊 Estado del mar: ${order.seaStatus === "apto" ? "apto" : order.seaStatus === "suspendido" ? "salida suspendida" : "a confirmar por coordinación"}`,
    "Ante cualquier duda, respondé este mensaje.",
  ].join("\n");
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
}
