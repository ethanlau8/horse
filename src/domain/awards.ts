import type { Unit } from "./catalogue";

export type AwardSource = Readonly<{
  type: "selection" | "fixed" | "manual" | "duplication";
  id: string;
}>;

export type AwardBeneficiary =
  | Readonly<{ type: "player"; id: string }>
  | Readonly<{ type: "army"; id: string }>;

export type ArmyAssignment = Readonly<{ playerId: string; armyId: string }>;

type AwardFacts = Readonly<{
  id: string;
  source: AwardSource;
  beneficiary: AwardBeneficiary;
  unitId: string;
  unitCost: number;
  catalogueVersion: string;
  quantity: number;
  role: "ordinary" | "designated-leader";
}>;

export type Award = AwardFacts &
  (
    | Readonly<{ status: "unassigned" }>
    | Readonly<{ status: "pending"; armyId: string }>
    | Readonly<{ status: "deployed"; armyId: string; retainedQuantity: number }>
    | Readonly<{ status: "removed"; armyId: string }>
    | Readonly<{ status: "waived"; armyId?: string }>
  );

type AwardRequest = Omit<AwardFacts, "unitId" | "unitCost"> & {
  unit: Pick<Unit, "id" | "cost">;
};

export function generateAward({ unit, ...facts }: AwardRequest): Award {
  const identities = [
    facts.id,
    facts.source.id,
    facts.beneficiary.id,
    unit.id,
    facts.catalogueVersion,
  ];
  if (identities.some((id) => !id.trim())) {
    throw new Error("Award identities and catalogue version are required");
  }
  if (!Number.isSafeInteger(facts.quantity) || facts.quantity < 1) {
    throw new Error("Award quantity must be a positive integer");
  }
  if (facts.role === "designated-leader" && facts.quantity !== 1) {
    throw new Error("A designation applies to one award unit");
  }
  if (
    !Number.isSafeInteger(unit.cost) ||
    unit.cost < 0 ||
    !Number.isSafeInteger(unit.cost * facts.quantity)
  ) {
    throw new Error("Award cost is not a valid points amount");
  }

  return {
    ...facts,
    source: { ...facts.source },
    beneficiary: { ...facts.beneficiary },
    unitId: unit.id,
    unitCost: unit.cost,
    status: "unassigned",
  };
}

export function assignAward(
  award: Award,
  assignments: readonly ArmyAssignment[],
  awards: readonly Award[] = [],
): Award {
  if (award.status !== "unassigned") {
    throw new Error("Only an unassigned award can be assigned");
  }
  const { beneficiary } = award;
  const targets = assignments.filter((assignment) =>
    beneficiary.type === "player"
      ? assignment.playerId === beneficiary.id
      : assignment.armyId === beneficiary.id,
  );
  if (targets.length !== 1) {
    throw new Error("Award beneficiary must resolve to exactly one army");
  }
  const { armyId } = targets[0];
  if (
    award.role === "designated-leader" &&
    awards.some(
      (other) =>
        other.role === "designated-leader" &&
        (other.status === "pending" || other.status === "deployed") &&
        other.armyId === armyId,
    )
  ) {
    throw new Error("An army can have only one designated leader");
  }

  return { ...award, status: "pending", armyId };
}

export function deployAward(award: Award): Award {
  if (award.status !== "pending") {
    throw new Error("Only a pending award can be deployed");
  }
  return { ...award, status: "deployed", retainedQuantity: award.quantity };
}

export function removeAwardUnits(award: Award, count: number): Award {
  if (award.status !== "deployed") {
    throw new Error("Only a deployed award can be removed");
  }
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > award.retainedQuantity
  ) {
    throw new Error(
      "Removal quantity must be within the retained award quantity",
    );
  }
  const { retainedQuantity, ...facts } = award;
  return count === retainedQuantity
    ? { ...facts, status: "removed" }
    : { ...award, retainedQuantity: retainedQuantity - count };
}

export function waiveAward(award: Award): Award {
  if (award.status !== "unassigned" && award.status !== "pending") {
    throw new Error("Only an unfulfilled award can be waived");
  }
  return { ...award, status: "waived" };
}
