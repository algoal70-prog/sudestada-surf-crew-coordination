import { fortnightOf, getPaid } from "@/lib/business";
import { orderTitle } from "@/lib/format";
import type { Activity, Group, Movement, Order, Shift } from "@/types";

export interface MarginReportRow {
  orderId: string;
  code: string;
  title: string;
  activity: Activity | "Clase individual";
  date: string;
  period: string;
  shift: Shift;
  participants: number;
  price: number;
  charged: number;
  crew: number;
  wear: number;
  internal: number;
  margin: number;
}

type ReportData = { orders: Order[]; groups: Group[]; movements: Movement[] };

/** Una fila por orden cerrada; el margen sale de cobros reales menos costos internos de esa orden. */
export function buildMarginReport(data: ReportData, period = "todas"): MarginReportRow[] {
  return data.orders
    .filter((order) => order.status === "cerrada" && (period === "todas" || fortnightOf(order.date) === period))
    .map((order): MarginReportRow => {
      const movements = data.movements.filter((item) => item.orderId === order.id);
      const crew = movements.filter((item) => item.type === "costo_cuadrilla").reduce((sum, item) => sum + item.amount, 0);
      const wear = movements.filter((item) => item.type === "desgaste").reduce((sum, item) => sum + item.amount, 0);
      const charged = getPaid(order.id, movements);
      return {
        orderId: order.id,
        code: order.code,
        title: orderTitle(order, data.groups.find((item) => item.id === order.groupId)),
        activity: order.kind === "individual" ? "Clase individual" : order.activity,
        date: order.date,
        period: fortnightOf(order.date),
        shift: order.shift,
        participants: order.participants,
        price: order.total,
        charged,
        crew,
        wear,
        internal: crew + wear,
        margin: charged - crew - wear,
      };
    })
    .sort((a, b) => `${a.date}${a.code}`.localeCompare(`${b.date}${b.code}`));
}

/** El CSV se genera de las mismas filas que ve la pantalla, con el filtro ya aplicado. */
export function marginReportCsv(rows: MarginReportRow[]) {
  const lines = [
    ["orden", "titular", "disciplina", "fecha", "quincena", "turno", "integrantes", "precio", "cobrado", "costo_cuadrilla", "desgaste", "facturacion_interna", "margen"],
    ...rows.map((row) => [
      row.code, row.title, row.activity, row.date, row.period, row.shift, String(row.participants), String(row.price),
      String(row.charged), String(row.crew), String(row.wear), String(row.internal), String(row.margin),
    ]),
  ];
  return `\ufeff${lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n")}`;
}
