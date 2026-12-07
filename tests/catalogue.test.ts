import { expect, it } from "vitest";
import rawCatalogue from "../data/unit-catalogue.json";
import {
  findUnit,
  parseCatalogue,
  referenceCatalogue,
  standardFactions,
  wheelUnits,
} from "../src/domain/catalogue";

it("loads the provisional official roster, faction classes, and distinct Flag Bearer identities", () => {
  expect(referenceCatalogue.version).toBe("0.3-working");
  expect(referenceCatalogue.priceStatus).toContain("Historical reference");
  expect(
    new Set(referenceCatalogue.units.map(({ faction }) => faction)),
  ).toEqual(new Set([...standardFactions, "Legacy", "Secret"]));
  expect(wheelUnits("units")).toHaveLength(139);
  expect(wheelUnits("leaders")).toHaveLength(17);
  expect(findUnit("legacy:flag-bearer")).toMatchObject({
    name: "Flag Bearer",
    cost: 500,
  });
  expect(findUnit("legacy:banner-bearer")).toMatchObject({
    name: "Banner Bearer",
    cost: 100,
  });
  expect(
    wheelUnits("units").filter(({ name }) =>
      ["Dark Peasant", "Super Peasant", "Super Boxer"].includes(name),
    ),
  ).toHaveLength(3);
  expect(wheelUnits("units").some(({ name }) => name === "Rambo")).toBe(false);
});

it("rejects duplicate identities, unsupported factions, invalid prices, and leaders outside the official pool", () => {
  const unit = rawCatalogue.units[0];
  for (const units of [
    [unit, unit],
    [{ ...unit, faction: "Special" }],
    [{ ...unit, cost: -1 }],
    [{ ...unit, units_wheel: false, leaders_wheel: true }],
  ]) {
    expect(() => parseCatalogue({ ...rawCatalogue, units })).toThrow();
  }
});
