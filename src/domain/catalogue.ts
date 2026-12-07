import { z } from "zod";
import workingData from "../../data/unit-catalogue.json";

export const standardFactions = [
  "Ancient",
  "Dynasty",
  "Fantasy Evil",
  "Fantasy Good",
  "Farmer",
  "Medieval",
  "Pirate",
  "Renaissance",
  "Spooky",
  "Tribal",
  "Viking",
  "Wild West",
] as const;
export const standardFactionSchema = z.enum(standardFactions);
export type StandardFaction = z.infer<typeof standardFactionSchema>;
export const factionSchema = z.enum([...standardFactions, "Legacy", "Secret"]);
export type Faction = z.infer<typeof factionSchema>;

const unitIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$/);
const textField = z.string().trim().min(1);
const rawUnitSchema = z.strictObject({
  id: unitIdSchema,
  name: textField,
  faction: factionSchema,
  cost: z.int().nonnegative(),
  melee: z.boolean(),
  ranged: z.boolean(),
  support_exception: z.boolean(),
  units_wheel: z.boolean(),
  leaders_wheel: z.boolean(),
});

const rawCatalogueSchema = z
  .strictObject({
    version: textField,
    price_status: textField,
    classification_status: textField,
    source: textField,
    units: z.array(rawUnitSchema).min(1),
  })
  .superRefine(({ units }, context) => {
    const ids = new Set<string>();
    for (const [index, unit] of units.entries()) {
      if (ids.has(unit.id))
        context.addIssue({
          code: "custom",
          path: ["units", index, "id"],
          message: "Duplicate unit ID",
        });
      if (unit.leaders_wheel && !unit.units_wheel)
        context.addIssue({
          code: "custom",
          path: ["units", index, "leaders_wheel"],
          message: "Leader must be in the official unit pool",
        });
      ids.add(unit.id);
    }
  });

export function parseCatalogue(input: unknown) {
  const data = rawCatalogueSchema.parse(input);
  return {
    version: data.version,
    priceStatus: data.price_status,
    classificationStatus: data.classification_status,
    source: data.source,
    units: data.units.map(
      ({ support_exception, units_wheel, leaders_wheel, ...unit }) => ({
        ...unit,
        supportException: support_exception,
        unitsWheel: units_wheel,
        leadersWheel: leaders_wheel,
      }),
    ),
  };
}

export type Catalogue = ReturnType<typeof parseCatalogue>;
export type Unit = Catalogue["units"][number];

export const referenceCatalogue = parseCatalogue(workingData);

export function findUnit(
  unitId: string,
  catalogue: Catalogue = referenceCatalogue,
): Unit | undefined {
  return catalogue.units.find(({ id }) => id === unitId);
}

export function wheelUnits(
  kind: "units" | "leaders",
  catalogue: Catalogue = referenceCatalogue,
): Unit[] {
  return catalogue.units.filter((unit) =>
    kind === "units" ? unit.unitsWheel : unit.leadersWheel,
  );
}
