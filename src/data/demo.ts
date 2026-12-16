import {
  addDays,
  addManualMovement,
  addMember,
  addSettlementAdjustment,
  approveProposal,
  closeOrder,
  confirmReturn,
  createIndividualClass,
  createProposal,
  createProposalVersion,
  getDraftSettlements,
  issueSettlement,
  paySettlement,
  registerDeposit,
  requestChanges,
  saveCrewHours,
  sendBudget,
  setAttendance,
  setSeaReport,
  toDateKey,
  type ProposalInput,
} from "@/lib/business";
import type { ChangeProposal, Command, CrewMember, Group, InventoryItem, ItemCategory, OperationsData, Profile } from "@/types";

/** Usuarios de prueba: uno por rol, más un segundo responsable y un segundo profe. Sin nombres de personas. */
export const demoProfiles: Profile[] = [
  { id: "demo-coordinacion", fullName: "Coordinación Demo", email: "coordinacion@sudestada.demo", phone: "+54 9 223 555-0101", role: "coordinacion" },
  { id: "demo-responsable", fullName: "Responsable Colegio", email: "colegio@sudestada.demo", phone: "+54 9 223 555-0102", role: "responsable" },
  { id: "demo-responsable-2", fullName: "Responsable Universidad", email: "universidad@sudestada.demo", phone: "+54 9 223 555-0105", role: "responsable" },
  { id: "demo-profe", fullName: "Profe A", email: "profe.a@sudestada.demo", phone: "+54 9 223 555-0103", role: "profe", specialty: "Instructor de surf · Natación" },
  { id: "demo-profe-2", fullName: "Profe B", email: "profe.b@sudestada.demo", phone: "+54 9 223 555-0106", role: "profe", specialty: "Instructor de surf · Educación física" },
  { id: "demo-equipo", fullName: "Encargado de equipo", email: "equipo@sudestada.demo", phone: "+54 9 223 555-0104", role: "equipo", specialty: "Inventario y reparaciones" },
  ..."CDEFGHI".split("").map((letter): Profile => ({ id: `demo-profe-${letter.toLowerCase()}`, fullName: `Profe ${letter}`, email: `profe.${letter.toLowerCase()}@sudestada.demo`, phone: "", role: "profe" })),
  { id: "demo-responsable-3", fullName: "Responsable Empresa", email: "empresa@sudestada.demo", phone: "", role: "responsable" },
  { id: "demo-responsable-6", fullName: "Responsable Egresados", email: "egresados@sudestada.demo", phone: "", role: "responsable" },
];

export const demoCrewProfileIds = ["demo-profe", "demo-profe-2", ..."CDEFGHI".split("").map((letter) => `demo-profe-${letter.toLowerCase()}`)];

const group = (id: string, name: string, kind: Group["kind"], responsibleId: string, ageRange: string, notes: string): Group => ({
  id, name, kind, contactName: `Contacto ${name}`, email: `${id}@sudestada.demo`, phone: "+54 9 223 555-0100", responsibleId, ageRange, notes,
});
const groups: Group[] = [
  group("g1", "Colegio de prueba", "Colegio", "demo-responsable", "12 a 15 años", "Dos divisiones. Autorizaciones reunidas por la escuela."),
  group("g2", "Universidad de prueba", "Universidad", "demo-responsable-2", "18 a 24 años", "Salida del centro de estudiantes."),
  group("g3", "Equipo de trabajo de prueba", "Equipo de trabajo", "demo-responsable-3", "24 a 52 años", "Jornada de integración."),
  group("g4", "Club deportivo de prueba", "Gimnasio o club deportivo", "demo-responsable-4", "16 a 38 años", "Todos saben nadar."),
  group("g5", "Familia de prueba", "Familia", "demo-responsable-5", "4 a 46 años", "Dos familias con chicos de jardín y primaria."),
  group("g6", "Egresados de prueba", "Egresados", "demo-responsable-6", "17 a 18 años", "Viaje de egresados de 5.° año."),
  group("g7", "Despedida de prueba", "Despedida", "demo-responsable-7", "25 a 35 años", "Despedida de fin de año."),
];

function stock(category: ItemCategory, name: string, prefix: string, sizes: [string, number][], start = 0): InventoryItem[] {
  let index = start;
  return sizes.flatMap(([size, count]) =>
    Array.from({ length: count }, (): InventoryItem => {
      index += 1;
      return {
        id: `${prefix.toLowerCase()}-${String(index).padStart(3, "0")}`,
        assetCode: `${prefix}-${String(index).padStart(3, "0")}`,
        name,
        category,
        size,
        status: "disponible",
        condition: index % 6 === 0 ? "Regular" : "Bueno",
        purchaseDate: "2025-11-20",
      };
    }),
  );
}

/** Inventario de ejemplo del catálogo. Los trajes largos se reservan antes que los cortos. */
function buildInventory(): InventoryItem[] {
  return [
    ...stock("Tabla", "Tabla soft", "TAB", [["6 pies", 6], ["7 pies", 12], ["8 pies", 18], ["9 pies", 14]]),
    ...stock("SUP", "Tabla de SUP", "SUP", [[`10'6"`, 2], [`11'6"`, 2]]),
    ...stock("Traje", "Traje largo", "TRA", [["XS", 10], ["S", 16], ["M", 20], ["L", 16], ["XL", 8]]),
    ...stock("Traje", "Traje corto", "TRA", [["XS", 4], ["S", 7], ["M", 8], ["L", 7], ["XL", 4]], 70),
    ...stock("Chaleco", "Chaleco", "CHA", [["Único", 20]]),
    ...stock("Boya", "Boya de aguas abiertas", "BOY", [["Única", 15]]),
    ...stock("Material", "Kit de material didáctico Peque Surf", "KIT", [["Único", 1]]),
  ];
}

const SPECIALTIES: string[][] = [
  ["surf", "natación"],
  ["surf", "educación física"],
  ["surf", "guardavidas"],
  ["surf", "educación física"],
  ["natación", "guardavidas"],
  ["surf", "natación"],
  ["surf", "educación física", "guardavidas"],
  ["surf"],
  ["natación", "guardavidas"],
];
const crew: CrewMember[] = SPECIALTIES.map((specialties, index) => ({
  id: `c${index + 1}`,
  profileId: demoCrewProfileIds[index] ?? null,
  fullName: `Profe ${"ABCDEFGHI"[index]}`,
  phone: `+54 9 223 555-01${String(index + 11)}`,
  specialties,
  active: true,
}));

type Person = [weightKg: number, wetsuitSize: string, age: number];
const people = (count: number, person: Person): Person[] => Array.from({ length: count }, () => person);

export function createDemoData(now = new Date()): OperationsData {
  const today = toDateKey(now);
  const at = (offset: number, hour = 10) => new Date(`${addDays(today, offset)}T${String(hour).padStart(2, "0")}:00:00-03:00`);
  const day = (offset: number) => addDays(today, offset);
  // Primer sábado a partir de pasado mañana: ahí vive el caso de aceptación.
  let saturdayOffset = 3;
  while (new Date(`${day(saturdayOffset)}T12:00:00Z`).getUTCDay() !== 6) saturdayOffset += 1;
  const saturday = day(saturdayOffset);

  let data: OperationsData = {
    groups, proposals: [], orders: [], members: [], inventory: buildInventory(), reservations: [], crew, assignments: [],
    seaReports: [], movements: [], damages: [], settlements: [], adjustments: [], commands: [], changeProposals: [],
  };

  const quote = (input: ProposalInput, created: Date) => {
    const proposal = createProposal(data, input, created);
    data = sendBudget(proposal.data, proposal.proposalId, created);
    return proposal.proposalId;
  };
  const list = (target: { orderId: string } | { proposalId: string }, persons: Person[], when: Date) => {
    persons.forEach(([weightKg, wetsuitSize, age], index) => {
      data = addMember(
        data,
        { ...target, fullName: `Integrante ${index + 1}`, age, weightKg, wetsuitSize, experience: index % 4 === 0 ? "Principiante" : "Primera vez", medicalNotes: index === 1 ? "Asma leve; lleva inhalador." : "" },
        when,
      );
    });
  };
  /** Recorre el camino real: solicitud, presupuesto, aprobación y seña. */
  const confirm = (input: ProposalInput, created: Date, persons: Person[] = []) => {
    const proposalId = quote(input, created);
    list({ proposalId }, persons, created);
    data = approveProposal(data, proposalId, new Date(created.getTime() + 20 * 3_600_000));
    const result = registerDeposit(data, proposalId, { method: "Transferencia" }, new Date(created.getTime() + 44 * 3_600_000));
    data = result.data;
    return result.orderId;
  };
  const finish = (orderId: string, when: Date) => {
    const order = data.orders.find((item) => item.id === orderId);
    data.members.filter((item) => item.orderId === orderId).forEach((member, index) => {
      data = setAttendance(data, member.id, index !== 2);
    });
    for (const assignment of data.assignments.filter((item) => item.orderId === orderId)) {
      data = saveCrewHours(data, assignment.id, order?.blocks ?? 1);
    }
    data = confirmReturn(data, orderId);
    if (order && order.total > order.depositAmount) {
      data = addManualMovement(data, { orderId, type: "cobro", concept: `Saldo ${order.code}`, amount: order.total - order.depositAmount, method: "Transferencia", direction: "entrada", date: toDateKey(when) }, when);
    }
    data = closeOrder(data, orderId, when);
  };
  const base = { minAge: 12, maxAge: 15, notes: "" };
  const adults: Person[] = [[70, "M", 30], [72, "M", 34], [80, "L", 41], [84, "L", 28]];

  // ── Jornadas cerradas: alimentan la facturación interna y las liquidaciones por quincena.
  const supClosed = confirm({ ...base, groupId: "g4", activity: "SUP", requestedDate: day(-20), shift: "Mañana", participants: 4, blocks: 1, minAge: 16, maxAge: 38, notes: "Travesía corta dentro de la escollera." }, at(-28), adults);
  data = setSeaReport(data, { date: day(-20), shift: "Mañana", status: "apto", notes: "Mar planchado, viento leve del oeste." }, at(-20, 7));
  finish(supClosed, at(-20, 13));

  const schoolClosed = confirm({ ...base, groupId: "g1", activity: "Surf en grupo", requestedDate: day(-18), shift: "Mañana", participants: 12, blocks: 2, notes: "Primera salida del colegio." }, at(-27), [...people(8, [50, "S", 13]), ...people(4, [62, "M", 15])]);
  data = setSeaReport(data, { date: day(-18), shift: "Mañana", status: "apto", notes: "Olas de medio metro, ideales para iniciación." }, at(-18, 7));
  finish(schoolClosed, at(-18, 13));

  const pastClass = createIndividualClass(data, { studentName: "Alumno 1", activity: "Surf en grupo", date: day(-19), shift: "Tarde", age: 29, weightKg: 61, wetsuitSize: "M" }, at(-21));
  data = addManualMovement(pastClass.data, { orderId: pastClass.orderId, type: "cobro", concept: "Clase individual Alumno 1", amount: 45000, method: "Efectivo", direction: "entrada", date: day(-19) }, at(-19, 15));
  finish(pastClass.orderId, at(-19, 19));

  // Liquidaciones: una pagada con un ajuste todavía sin aplicar, una emitida y el resto en borrador.
  const drafts = getDraftSettlements(data).sort((a, b) => a.period.localeCompare(b.period));
  const first = drafts.find((item) => item.crewMemberId === "c1");
  if (first) {
    data = issueSettlement(data, "c1", first.period, at(-12));
    const issued = data.settlements[0];
    if (issued) {
      data = paySettlement(data, issued.id, "Transferencia", at(-10));
      data = addSettlementAdjustment(data, issued.id, 9000, "Media hora de armado que no se había cargado", at(-8));
    }
  }
  const second = drafts.find((item) => item.crewMemberId === "c2");
  if (second) data = issueSettlement(data, "c2", second.period, at(-12));

  // ── En alerta hace más de 15 días sin acuerdo: corresponde la devolución total.
  const stuck = confirm({ ...base, groupId: "g3", activity: "Surf en grupo", requestedDate: day(-16), shift: "Tarde", participants: 10, blocks: 1, minAge: 24, maxAge: 52, notes: "Jornada de integración." }, at(-24));
  data = setSeaReport(data, { date: day(-16), shift: "Tarde", status: "no_apto", notes: "Sudestada fuerte, bandera roja todo el día." }, at(-16, 9));

  // ── Ayer a la tarde: jornada realizada, falta el cierre.
  confirm({ ...base, groupId: "g3", activity: "SUP", requestedDate: day(-1), shift: "Tarde", participants: 4, blocks: 1, minAge: 24, maxAge: 52, notes: "Segundo encuentro del equipo." }, at(-8), adults);
  data = setSeaReport(data, { date: day(-1), shift: "Tarde", status: "apto", notes: "Viento suave, sin rompiente en la escollera." }, at(-1, 13));

  // ── Caso de aceptación: el sábado a la mañana ya hay una orden de 14 y dos clases individuales.
  const saturdayOrder = confirm({ ...base, groupId: "g2", activity: "Surf en grupo", requestedDate: saturday, shift: "Mañana", participants: 14, blocks: 1, minAge: 18, maxAge: 24, notes: "Salida del centro de estudiantes." }, at(-6), [...people(9, [60, "M", 20]), ...people(5, [85, "L", 22])]);
  const classes = ["Alumno 2", "Alumno 3"].map((studentName) => {
    const result = createIndividualClass(data, { studentName, activity: "Surf en grupo", date: saturday, shift: "Mañana", age: 31, weightKg: 70, wetsuitSize: "M" }, at(-2));
    data = result.data;
    return result.orderId;
  });
  // El colegio de 26 ya aprobó y cargó su lista: al registrar la seña faltan 3 trajes talle M.
  const school = quote({ ...base, groupId: "g1", activity: "Surf en grupo", requestedDate: saturday, shift: "Mañana", participants: 26, blocks: 1, notes: "Dos divisiones juntas un sábado a la mañana." }, at(-2));
  list({ proposalId: school }, [...people(7, [60, "M", 14]), ...people(12, [54, "M", 13]), [82, "M", 15], ...people(6, [85, "L", 15])], at(-1));
  data = approveProposal(data, school, new Date(now.getTime() - 20 * 3_600_000));

  // ── Orden vigente del colegio, con cupo completo.
  const active = confirm({ ...base, groupId: "g1", activity: "Surf en grupo", requestedDate: day(saturdayOffset + 3), shift: "Tarde", participants: 16, blocks: 2, notes: "Dos bloques con pausa para hidratación." }, at(-5), [...people(10, [52, "S", 13]), ...people(6, [64, "M", 15])]);

  // ── Aguas abiertas con el mar recién marcado no apto: se reprograma una vez sin costo.
  const openWater = confirm({ ...base, groupId: "g4", activity: "Aguas abiertas", requestedDate: day(saturdayOffset + 1), shift: "Tarde", participants: 6, blocks: 1, minAge: 16, maxAge: 38, notes: "Circuito de 800 m con boyas." }, at(-6), [...people(3, [68, "M", 27]), ...people(3, [80, "L", 33])]);
  const seaTime = at(0, 8);
  data = setSeaReport(data, { date: day(saturdayOffset + 1), shift: "Tarde", status: "no_apto", notes: "Parte de coordinación: mar de fondo. No se sale." }, seaTime);
  data = setSeaReport(data, { date: day(1), shift: "Mañana", status: "restringido", notes: "Solo orilla: corriente lateral marcada." }, seaTime);

  // ── Solicitudes en curso, una por estado.
  const family = createProposal(data, { ...base, groupId: "g5", activity: "Surf en familia", requestedDate: day(10), shift: "Mediodía", participants: 8, blocks: 1, minAge: 6, maxAge: 46, notes: "Pedido original de dos familias." }, at(-3));
  data = sendBudget(family.data, family.proposalId, at(-3));
  data = createProposalVersion(data, family.proposalId, { ...base, groupId: "g5", activity: "Surf en familia", requestedDate: day(10), shift: "Mediodía", participants: 6, blocks: 1, minAge: 6, maxAge: 46, snack: true, notes: "Bajan dos integrantes y suman refrigerio." }, at(-1)).data;
  data = createProposal(data, { ...base, groupId: "g5", activity: "Peque Surf", requestedDate: day(12), shift: "Mañana", participants: 4, blocks: 1, minAge: 4, maxAge: 7, notes: "Consulta recién recibida." }, at(0, 8)).data;
  const graduates = quote({ ...base, groupId: "g6", activity: "Surf en grupo", requestedDate: day(15), shift: "Mañana", participants: 20, blocks: 2, minAge: 17, maxAge: 18, notes: "Viaje de egresados." }, at(-2));
  data = requestChanges(data, graduates, "Piden pasar a la tarde y sumar refrigerio.", at(-1));
  const lapsed = quote({ ...base, groupId: "g4", activity: "SUP", requestedDate: day(11), shift: "Tarde", participants: 4, blocks: 1, minAge: 16, maxAge: 38, extraLifeguards: 1, notes: "Piden un guardavidas extra." }, at(-5));
  data = approveProposal(data, lapsed, at(-4));
  quote({ ...base, groupId: "g7", activity: "SUP", requestedDate: day(20), shift: "Tarde", participants: 4, blocks: 1, minAge: 25, maxAge: 35, notes: "Consulta sin respuesta del grupo." }, at(-9));

  // ── Un daño abierto deja la tabla fuera de reserva.
  data = {
    ...data,
    damages: [{ id: "d1", itemId: "tab-050", orderId: null, description: "Quilla lateral despegada. No usar hasta reparar.", repairCost: 18000, status: "en_reparacion", reportedAt: at(-2).toISOString(), repairedAt: null }],
    inventory: data.inventory.map((item) => (item.id === "tab-050" ? { ...item, status: "en_reparacion" } : item)),
  };

  // ── Semilla del alcance reforzado. Son antecedentes: se cargan tal cual y no se vuelven a ejecutar,
  // así los cupos, cantidades y correlativos de arriba quedan como están.
  const coordination = { actorId: "demo-coordinacion", actorName: "Coordinación Demo" };
  const seaReport = data.seaReports.find((item) => item.date === day(saturdayOffset + 1) && item.shift === "Tarde");
  const applied = (revision: number, type: string, label: string, event: string, targetId: string | null, when: Date): Command => ({
    id: `cmd-000${revision}`, type, label, targetId, ...coordination, status: "aplicado", revision, event, reason: null, createdAt: when.toISOString(),
  });
  const commands: Command[] = [
    applied(1, "create_proposal", "Registrar solicitud", "SolicitudRegistrada", data.orders.find((item) => item.id === saturdayOrder)?.proposalId ?? null, at(-6)),
    applied(2, "register_deposit", "Registrar seña y confirmar", "SeñaRegistrada", saturdayOrder, at(-4, 6)),
    applied(3, "create_individual_class", "Cargar clase individual", "ClaseIndividualConfirmada", classes[0] ?? null, at(-2)),
    applied(4, "close_order", "Cerrar jornada", "JornadaCerrada", schoolClosed, at(-18, 13)),
    applied(5, "set_sea_report", "Marcar estado del mar", "MarMarcado", seaReport?.id ?? null, seaTime),
    { id: "cmd-0006", type: "reschedule_order", label: "Reprogramar o mover turno", targetId: stuck, ...coordination, status: "rechazado", revision: null, event: null, reason: "No hay equipo y cuadrilla disponibles en ese turno", createdAt: at(-9).toISOString() },
  ];
  const member = data.members.find((item) => item.orderId === active && item.wetsuitSize === "M");
  const change = (id: string, fields: Partial<ChangeProposal>): ChangeProposal => ({
    id, kind: "cambiar_talle", orderId: active, memberId: null, wetsuitSize: null, date: null, shift: null, reason: "", status: "pendiente",
    createdBy: "demo-responsable", createdByName: "Responsable Colegio", reviewedBy: null, reviewedByName: null, reviewNote: "", createdAt: at(-1).toISOString(), reviewedAt: null,
    ...fields,
  });
  const changeProposals: ChangeProposal[] = [
    change("chg-0001", { memberId: member?.id ?? null, wetsuitSize: "L", reason: "Avisaron que el talle M le queda chico." }),
    change("chg-0002", {
      kind: "mover_turno", date: saturday, shift: "Mañana", reason: "Prefieren salir el sábado a la mañana.", status: "rechazada",
      reviewedBy: "demo-coordinacion", reviewedByName: "Coordinación Demo", reviewNote: "Ese turno ya no tiene cupo de profes ni de trajes.",
      createdAt: at(-3).toISOString(), reviewedAt: at(-2).toISOString(),
    }),
  ];
  void openWater;
  return { ...data, commands: commands.reverse(), changeProposals };
}
