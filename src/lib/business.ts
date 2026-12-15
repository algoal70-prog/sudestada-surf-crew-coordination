import type {
  Activity,
  AllocationResult,
  CrewAssignment,
  CrewMember,
  EquipmentReservation,
  InventoryItem,
  Movement,
  OperationsData,
  Order,
} from "@/types";

export const ACTIVITY_RULES: Record<Activity, { ratio: number; unitPrice: number }> = {
  "Surf en grupo": { ratio: 6, unitPrice: 20000 },
  "Surf en familia": { ratio: 4, unitPrice: 24000 },
  "Peque Surf": { ratio: 2, unitPrice: 22000 },
  SUP: { ratio: 4, unitPrice: 26000 },
  "Aguas abiertas": { ratio: 3, unitPrice: 30000 },
};

export function getCrewRequirements(participants: number, activity: Activity) {
  if (!Number.isInteger(participants) || participants < 1) {
    throw new Error("La cantidad de participantes debe ser un entero positivo");
  }
  return {
    instructors: Math.ceil(participants / ACTIVITY_RULES[activity].ratio),
    lifeguards: Math.max(1, Math.ceil(participants / 20)),
  };
}

export function calculateBudget(participants: number, activity: Activity, blocks: number) {
  const rule = ACTIVITY_RULES[activity];
  const multiplier = 1 + Math.max(0, blocks - 1) * 0.5;
  return {
    unitPrice: Math.round(rule.unitPrice * multiplier),
    total: Math.round(participants * rule.unitPrice * multiplier),
  };
}

export function hasOpenWaterQualifiedCrew(
  activity: Activity,
  orderId: string,
  assignments: CrewAssignment[],
  crew: CrewMember[],
) {
  if (activity !== "Aguas abiertas") return true;
  const instructors = assignments.filter(
    (assignment) => assignment.orderId === orderId && assignment.role === "profe",
  );
  if (instructors.length === 0) return false;
  return instructors.every((assignment) => {
    const member = crew.find((item) => item.id === assignment.crewMemberId);
    return Boolean(
      member?.specialties.some((specialty) =>
        ["natación", "guardavidas"].includes(specialty.toLocaleLowerCase("es")),
      ),
    );
  });
}

export function getCollected(orderId: string, movements: Movement[]) {
  return movements
    .filter((movement) => movement.orderId === orderId && movement.type === "cobro")
    .reduce((sum, movement) => sum + movement.amount, 0);
}

export function getBalance(order: Order, movements: Movement[]) {
  const adjustments = movements
    .filter((movement) => movement.orderId === order.id && movement.type === "ajuste")
    .reduce((sum, movement) => sum + (movement.direction === "entrada" ? movement.amount : -movement.amount), 0);
  return Math.max(0, order.total - getCollected(order.id, movements) - adjustments);
}

export function getOrderShortages(
  order: Order,
  data: Pick<OperationsData, "assignments" | "crew" | "reservations" | "inventory">,
) {
  const required = getCrewRequirements(order.participants, order.activity);
  const orderAssignments = data.assignments.filter((item) => item.orderId === order.id);
  const instructors = orderAssignments.filter((item) => item.role === "profe").length;
  const lifeguards = orderAssignments.filter((item) => item.role === "guardavida").length;
  const requiredCategory = order.activity === "SUP" ? "SUP" : "Tabla";
  const itemIds = data.reservations
    .filter((item) => item.orderId === order.id)
    .map((item) => item.itemId);
  const boards = data.inventory.filter(
    (item) => itemIds.includes(item.id) && item.category === requiredCategory,
  ).length;
  const wetsuits = data.inventory.filter(
    (item) => itemIds.includes(item.id) && item.category === "Traje",
  ).length;
  const shortages: string[] = [];
  if (instructors < required.instructors) {
    shortages.push(`Falta ${required.instructors - instructors} profe${required.instructors - instructors === 1 ? "" : "s"}`);
  }
  if (lifeguards < required.lifeguards) {
    shortages.push(`Falta ${required.lifeguards - lifeguards} guardavida${required.lifeguards - lifeguards === 1 ? "" : "s"}`);
  }
  if (boards < order.participants) shortages.push(`Faltan ${order.participants - boards} tablas`);
  if (wetsuits < order.participants) shortages.push(`Faltan ${order.participants - wetsuits} trajes`);
  if (!hasOpenWaterQualifiedCrew(order.activity, order.id, data.assignments, data.crew)) {
    shortages.push("Aguas abiertas exige profes con natación o guardavidas");
  }
  return shortages;
}

function overlaps(a: Order, b: Order) {
  return a.id !== b.id && a.date === b.date && a.shift === b.shift && a.status !== "suspendida";
}

export function allocateResources(
  order: Order,
  data: Pick<
    OperationsData,
    "orders" | "inventory" | "reservations" | "crew" | "assignments"
  >,
): AllocationResult {
  const now = new Date().toISOString();
  const conflictingOrders = data.orders.filter((candidate) => overlaps(order, candidate));
  const conflictingOrderIds = conflictingOrders.map((item) => item.id);
  const reservedElsewhere = new Set(
    data.reservations
      .filter((reservation) => conflictingOrderIds.includes(reservation.orderId))
      .map((reservation) => reservation.itemId),
  );
  const alreadyReserved = new Set(
    data.reservations.filter((reservation) => reservation.orderId === order.id).map((item) => item.itemId),
  );
  const available = data.inventory.filter(
    (item) =>
      item.status === "disponible" && !reservedElsewhere.has(item.id) && !alreadyReserved.has(item.id),
  );
  const requiredCategory = order.activity === "SUP" ? "SUP" : "Tabla";
  const currentItemIds = data.reservations
    .filter((reservation) => reservation.orderId === order.id)
    .map((reservation) => reservation.itemId);
  const currentBoards = data.inventory.filter(
    (item) => currentItemIds.includes(item.id) && item.category === requiredCategory,
  ).length;
  const currentWetsuits = data.inventory.filter(
    (item) => currentItemIds.includes(item.id) && item.category === "Traje",
  ).length;
  const boardsNeeded = Math.max(0, order.participants - currentBoards);
  const wetsuitsNeeded = Math.max(0, order.participants - currentWetsuits);
  const selectedBoards = available
    .filter((item) => item.category === requiredCategory)
    .slice(0, boardsNeeded);
  const selectedWetsuits = available
    .filter((item) => item.category === "Traje")
    .slice(0, wetsuitsNeeded);
  const selected = [...selectedBoards, ...selectedWetsuits];
  const reservations: EquipmentReservation[] = selected.map((item, index) => ({
    id: `res-${order.id}-${Date.now()}-${index}`,
    orderId: order.id,
    itemId: item.id,
    createdAt: now,
  }));

  const busyCrew = new Set(
    data.assignments
      .filter((assignment) => conflictingOrderIds.includes(assignment.orderId))
      .map((assignment) => assignment.crewMemberId),
  );
  const assignedHere = new Set(
    data.assignments
      .filter((assignment) => assignment.orderId === order.id)
      .map((assignment) => assignment.crewMemberId),
  );
  const required = getCrewRequirements(order.participants, order.activity);
  const currentAssignments = data.assignments.filter((assignment) => assignment.orderId === order.id);
  const instructorsNeeded = Math.max(
    0,
    required.instructors - currentAssignments.filter((item) => item.role === "profe").length,
  );
  const lifeguardsNeeded = Math.max(
    0,
    required.lifeguards - currentAssignments.filter((item) => item.role === "guardavida").length,
  );
  const eligibleCrew = data.crew.filter(
    (member) => member.active && !busyCrew.has(member.id) && !assignedHere.has(member.id),
  );
  const eligibleInstructors = eligibleCrew.filter(
    (member) =>
      member.role === "profe" &&
      (order.activity !== "Aguas abiertas" ||
        member.specialties.some((specialty) =>
          ["natación", "guardavidas"].includes(specialty.toLocaleLowerCase("es")),
        )),
  );
  const selectedInstructors = eligibleInstructors.slice(0, instructorsNeeded);
  const selectedLifeguards = eligibleCrew
    .filter((member) => member.role === "guardavida")
    .slice(0, lifeguardsNeeded);
  const assignments: CrewAssignment[] = [...selectedInstructors, ...selectedLifeguards].map(
    (member, index) => ({
      id: `crew-${order.id}-${Date.now()}-${index}`,
      orderId: order.id,
      crewMemberId: member.id,
      role: selectedInstructors.some((item) => item.id === member.id) ? "profe" : "guardavida",
      amount: member.dayRate,
      settled: false,
    }),
  );

  const shortages: string[] = [];
  if (selectedBoards.length < boardsNeeded) {
    shortages.push(`${boardsNeeded - selectedBoards.length} ${requiredCategory === "SUP" ? "SUP" : "tablas"}`);
  }
  if (selectedWetsuits.length < wetsuitsNeeded) {
    shortages.push(`${wetsuitsNeeded - selectedWetsuits.length} trajes`);
  }
  if (selectedInstructors.length < instructorsNeeded) {
    shortages.push(`${instructorsNeeded - selectedInstructors.length} profes`);
  }
  if (selectedLifeguards.length < lifeguardsNeeded) {
    shortages.push(`${lifeguardsNeeded - selectedLifeguards.length} guardavidas`);
  }
  return { reservations, assignments, shortages };
}
