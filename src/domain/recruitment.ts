import {
  standardFactions,
  type Faction,
  type StandardFaction,
  type Unit,
} from "./catalogue";

export type RecruitmentPredicate =
  "at-least-250" | "at-most-250" | "melee" | "ranged";

export type RecruitmentPermission = Readonly<{
  baseFactions: readonly Faction[];
  additiveFactions: readonly Faction[];
  predicates: readonly RecruitmentPredicate[];
}>;

export type RecruitmentRule =
  | Readonly<{ type: "faction"; faction: Faction }>
  | Readonly<{ type: "filtered-standard"; predicate: RecruitmentPredicate }>
  | Readonly<{ type: "choice"; count: 1 | 2; factions: readonly string[] }>;

const standardFactionNames = new Set<string>(standardFactions);

function isStandardFaction(faction: string): faction is StandardFaction {
  return standardFactionNames.has(faction);
}

export function composeRecruitment(
  rule: RecruitmentRule,
  additiveFactions: readonly Faction[] = [],
): RecruitmentPermission {
  const additive = [...new Set(additiveFactions)];
  switch (rule.type) {
    case "faction":
      return {
        baseFactions: [rule.faction],
        additiveFactions: additive,
        predicates: [],
      };
    case "filtered-standard":
      return {
        baseFactions: standardFactions,
        additiveFactions: additive,
        predicates: [rule.predicate],
      };
    case "choice": {
      const choices = rule.factions.filter(isStandardFaction);
      if (
        choices.length !== rule.factions.length ||
        choices.length !== rule.count ||
        new Set(choices).size !== choices.length
      ) {
        throw new Error(
          `Choose ${rule.count} distinct standard faction${rule.count === 1 ? "" : "s"}`,
        );
      }
      return {
        baseFactions: choices,
        additiveFactions: additive,
        predicates: [],
      };
    }
  }
}

type RecruitmentUnit = Pick<Unit, "faction" | "cost" | "melee" | "ranged">;

const satisfies: Record<
  RecruitmentPredicate,
  (unit: RecruitmentUnit) => boolean
> = {
  "at-least-250": (unit) => unit.cost >= 250,
  "at-most-250": (unit) => unit.cost <= 250,
  melee: (unit) => unit.melee,
  ranged: (unit) => unit.ranged,
};

export function isRecruitmentEligible(
  unit: RecruitmentUnit,
  permission: RecruitmentPermission,
): boolean {
  return (
    (permission.baseFactions.includes(unit.faction) ||
      permission.additiveFactions.includes(unit.faction)) &&
    permission.predicates.every((predicate) => satisfies[predicate](unit))
  );
}
