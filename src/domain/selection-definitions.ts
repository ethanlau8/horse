import { z } from "zod";
import definitions from "../../data/wheel-definitions.json";
import {
  factionSchema,
  findUnit,
  referenceCatalogue,
  wheelUnits,
  type Catalogue,
} from "./catalogue";
import {
  baseWheelWeight,
  wheelPoolSchema,
  type WheelKind,
  type WheelPool,
} from "./selection";

const simple = <T extends string>(type: T) =>
  z.strictObject({ type: z.literal(type) });
const count = z.int().positive();
const award = z.strictObject({ unitId: z.string().min(1), count });
const operationSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("recruit-faction"),
    faction: factionSchema,
  }),
  z.strictObject({
    type: z.literal("recruit-cost"),
    operator: z.enum(["at-least", "at-most"]),
    cost: count,
  }),
  z.strictObject({
    type: z.literal("recruit-combat"),
    classification: z.enum(["melee", "ranged"]),
  }),
  z.strictObject({
    type: z.literal("choose-factions"),
    chooser: z.enum(["owner", "opponent"]),
    count: z.literal(1),
  }),
  simple("request-wacky"),
  z.strictObject({ type: z.literal("grant-bonus"), points: count }),
  z.strictObject({ type: z.literal("request-units"), count }),
  simple("delete-enemy"),
  z.strictObject({
    type: z.literal("reconstruct"),
    variant: z.enum(["pick-two", "special"]),
  }),
  z.strictObject({
    type: z.literal("activate-physics"),
    modifier: z.enum(["big", "small", "flight", "spin", "fast-missiles"]),
  }),
  simple("switch-armies"),
  simple("delegate-placement"),
  simple("rotate-boundary"),
  simple("randomise-leader"),
  simple("dupe-kings"),
  simple("grant-secret-permission"),
  award.extend({ type: z.literal("award-units") }),
  z.strictObject({
    type: z.literal("choose-unit-award"),
    choices: z.tuple([award, award]),
  }),
]);

const definitionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  label: z.string().min(1),
  firstMilestone: z
    .union([z.literal(3), z.literal(4), z.literal(5)])
    .default(3),
  availability: z
    .enum([
      "standard",
      "unresolved",
      "bug-dlc",
      "king-mode-inactive",
      "secret-permission-inactive",
    ])
    .default("standard"),
  removalPolicy: z.enum(["consume", "retain"]).default("consume"),
  operation: operationSchema,
});
export const wheelDefinitionSchema = definitionSchema.extend({
  id: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*(?::[a-z0-9]+(?:-[a-z0-9]+)*)?$/),
  operation: z.union([
    operationSchema,
    z.strictObject({
      type: z.enum(["select-unit", "select-leader"]),
      unitId: z.string().min(1),
    }),
  ]),
});
const dataSchema = z.strictObject({
  version: z.string().min(1),
  warriors: z.array(definitionSchema).min(1),
  losers: z.array(definitionSchema).min(1),
  wacky: z.array(definitionSchema).min(1),
});

export type WheelDefinition = Omit<
  z.infer<typeof definitionSchema>,
  "operation"
> & {
  operation:
    | z.infer<typeof operationSchema>
    | { type: "select-unit" | "select-leader"; unitId: string };
};

const data = dataSchema.parse(definitions);
export const wheelDefinitionsVersion = data.version;

export function buildWheelDefinitions(
  catalogue: Catalogue = referenceCatalogue,
): Record<WheelKind, WheelDefinition[]> {
  const wheels: Record<WheelKind, WheelDefinition[]> = {
    warriors: data.warriors,
    losers: data.losers,
    wacky: data.wacky,
    units: wheelUnits("units", catalogue).map((unit) => ({
      id: unit.id,
      label: unit.name,
      firstMilestone: 3,
      availability: "standard",
      removalPolicy: "consume",
      operation: { type: "select-unit", unitId: unit.id },
    })),
    leaders: wheelUnits("leaders", catalogue).map((unit) => ({
      id: unit.id,
      label: unit.name,
      firstMilestone: 5,
      availability: "standard",
      removalPolicy: "consume",
      operation: { type: "select-leader", unitId: unit.id },
    })),
  };
  for (const wheel of Object.values(wheels)) {
    if (new Set(wheel.map(({ id }) => id)).size !== wheel.length)
      throw new Error("Duplicate wheel definition ID");
    for (const { operation } of wheel) {
      if (
        operation.type === "award-units" &&
        !findUnit(operation.unitId, catalogue)
      ) {
        throw new Error(`Unknown fixed award unit ${operation.unitId}`);
      }
      if (
        operation.type === "choose-unit-award" &&
        operation.choices.some(({ unitId }) => !findUnit(unitId, catalogue))
      ) {
        throw new Error("Unknown unit in award choices");
      }
    }
  }
  return wheels;
}

export const standardWheelDefinitions = buildWheelDefinitions();

export type WheelSetup = {
  /** M3 development, M4 events, or M5+ complete gameplay. */
  milestone: 3 | 4 | 5;
  supportsBugDlc?: boolean;
  /** Set only for a personal pool. Bilateral draws always omit this. */
  playerId?: string;
};

export function buildWheelPool(
  kind: WheelKind,
  setup: WheelSetup,
  definitions = standardWheelDefinitions,
): WheelPool {
  return wheelPoolSchema.parse({
    id: setup.playerId ? `${kind}:player:${setup.playerId}` : `${kind}:shared`,
    entries: definitions[kind].map(
      ({ id, label, removalPolicy, firstMilestone, availability }) => ({
        id,
        label,
        removalPolicy,
        baseWeight: baseWheelWeight,
        currentWeight: baseWheelWeight,
        enabled:
          firstMilestone <= setup.milestone &&
          availability !== "unresolved" &&
          (availability !== "bug-dlc" || setup.supportsBugDlc === true),
        removed: false,
      }),
    ),
  });
}

export function wheelContextualExclusions(
  definitions: readonly WheelDefinition[],
  context: {
    warriorsFollowUp?: boolean;
    kingModeActiveOrScheduled?: boolean;
    secretPermissionActiveOrScheduled?: boolean;
  },
): string[] {
  return definitions
    .filter(
      ({ operation, availability }) =>
        (context.warriorsFollowUp && operation.type === "request-wacky") ||
        (context.kingModeActiveOrScheduled &&
          availability === "king-mode-inactive") ||
        (context.secretPermissionActiveOrScheduled &&
          availability === "secret-permission-inactive"),
    )
    .map(({ id }) => id);
}
