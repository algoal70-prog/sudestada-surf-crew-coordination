import { supabase } from "@/lib/supabase";
import type { OperationsData, Profile } from "@/types";

function camelize<T>(row: Record<string, unknown>): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      value,
    ]),
  ) as T;
}

export function snakeify(value: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      item,
    ]),
  );
}

const tablesByRole: Record<Profile["role"], (keyof OperationsData)[]> = {
  coordinacion: [
    "groups",
    "proposals",
    "orders",
    "members",
    "inventory",
    "reservations",
    "crew",
    "assignments",
    "movements",
    "damages",
  ],
  responsable: ["groups", "proposals", "orders", "members"],
  profe: ["groups", "orders", "crew", "assignments", "movements"],
  equipo: ["groups", "orders", "inventory", "reservations", "damages"],
};

const tableNames: Record<keyof OperationsData, string> = {
  groups: "groups",
  proposals: "proposals",
  orders: "work_orders",
  members: "order_members",
  inventory: "inventory_items",
  reservations: "equipment_reservations",
  crew: "crew_members",
  assignments: "crew_assignments",
  movements: "movements",
  damages: "damage_reports",
};

export async function fetchOperations(profile: Profile): Promise<OperationsData> {
  const client = supabase;
  if (!client) throw new Error("Supabase no está configurado");
  const result: OperationsData = {
    groups: [],
    proposals: [],
    orders: [],
    members: [],
    inventory: [],
    reservations: [],
    crew: [],
    assignments: [],
    movements: [],
    damages: [],
  };
  const rows = await Promise.all(
    tablesByRole[profile.role].map(async (key) => {
      const { data, error } = await client.from(tableNames[key]).select("*");
      if (error) throw new Error(`${tableNames[key]}: ${error.message}`);
      return [key, data] as const;
    }),
  );
  for (const [key, data] of rows) {
    (result[key] as unknown[]) = (data ?? []).map((row) =>
      camelize(row as Record<string, unknown>),
    );
  }
  return result;
}
