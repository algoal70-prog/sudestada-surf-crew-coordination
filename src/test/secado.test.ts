import { describe, expect, it } from "vitest";
import { createDemoData, demoProfiles } from "@/data/demo";
import { getItemStatus, setItemDrying } from "@/lib/business";
const now = new Date("2027-01-07T10:00:00-03:00");
describe("Secado y accesos individuales", () => {
  it("secándose no es un daño y vuelve al cupo solo cuando se marca seco", () => {
    const initial = createDemoData(now);
    const suit = initial.inventory.find((item) => item.category === "Traje" && item.status === "disponible");
    if (!suit) throw new Error("Falta un traje de prueba");
    const drying = setItemDrying(initial, suit.id, true, now);
    expect(drying.damages).toEqual(initial.damages);
    expect(drying.movements).toEqual(initial.movements);
    const drySuit = drying.inventory.find((item) => item.id === suit.id);
    if (!drySuit) throw new Error("Falta el traje puesto a secar");
    expect(getItemStatus(drySuit, drying.reservations, now, { date: "2027-01-12", shift: "Mañana" })).toBe("secando");
    const ready = setItemDrying(drying, suit.id, false, now);
    expect(ready.inventory.find((item) => item.id === suit.id)?.status).toBe("disponible");
  });
  it("no permite marcar seca una unidad averiada ni dar por reparada una unidad mediante secado", () => {
    const initial = createDemoData(now);
    const broken = initial.inventory.find((item) => item.status === "en_reparacion");
    if (!broken) throw new Error("Falta una unidad averiada");
    expect(() => setItemDrying(initial, broken.id, false, now)).toThrow("secándose");
    expect(() => setItemDrying(initial, broken.id, true, now)).toThrow("disponible");
  });
  it("cada uno de los nueve miembros de la cuadrilla tiene un acceso de profe propio", () => {
    const initial = createDemoData(now);
    expect(initial.crew).toHaveLength(9);
    expect(new Set(initial.crew.map((member) => member.profileId)).size).toBe(9);
    expect(initial.crew.every((member) => demoProfiles.some((profile) => profile.id === member.profileId && profile.role === "profe" && profile.fullName === member.fullName))).toBe(true);
  });
});
