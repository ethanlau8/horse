import type { Award } from "./awards";

export const STANDARD_ROUND_POINTS = 2_500;

export type Allocation = Readonly<{
  armyId: string;
  roundNumber: number;
  points: number;
}>;

export type PermanentBonus = Readonly<{
  id: string;
  armyId: string;
  points: number;
}>;

function pointsAmount(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("Points must be a nonnegative safe integer");
  }
  return value;
}

function sumPoints(values: readonly number[]): number {
  return values.reduce(
    (total, value) => pointsAmount(total + pointsAmount(value)),
    0,
  );
}

export function allocateRound(
  allocations: readonly Allocation[],
  roundNumber: number,
  armyIds: readonly [string, string],
  points = STANDARD_ROUND_POINTS,
): readonly Allocation[] {
  if (!Number.isSafeInteger(roundNumber) || roundNumber < 1) {
    throw new Error("Allocation requires a playable round number");
  }
  if (armyIds[0] === armyIds[1] || armyIds.some((id) => !id.trim())) {
    throw new Error("Allocation requires two distinct armies");
  }
  pointsAmount(points);
  const existing = allocations.filter(
    (entry) => entry.roundNumber === roundNumber,
  );
  if (existing.length === 0) {
    return [
      ...allocations,
      ...armyIds.map((armyId) => ({ armyId, roundNumber, points })),
    ];
  }
  if (
    existing.length === armyIds.length &&
    armyIds.every((armyId) =>
      existing.some(
        (entry) => entry.armyId === armyId && entry.points === points,
      ),
    )
  ) {
    return allocations;
  }
  throw new Error("Round already has conflicting allocation facts");
}

export type ArmyEconomyInput = Readonly<{
  armyId: string;
  allocations: readonly Allocation[];
  bonuses: readonly PermanentBonus[];
  awards: readonly Award[];
  /** Supply only a report that matches the current deployment. */
  actualValue?: number;
}>;

export function deriveArmyEconomy({
  armyId,
  allocations,
  bonuses,
  awards,
  actualValue,
}: ArmyEconomyInput) {
  const armyAllocations = allocations.filter(
    (allocation) => allocation.armyId === armyId,
  );
  const armyBonuses = bonuses.filter((bonus) => bonus.armyId === armyId);
  const assigned = awards.filter(
    (award) => "armyId" in award && award.armyId === armyId,
  );
  if (
    new Set(armyAllocations.map(({ roundNumber }) => roundNumber)).size !==
      armyAllocations.length ||
    new Set(armyBonuses.map(({ id }) => id)).size !== armyBonuses.length ||
    new Set(assigned.map(({ id }) => id)).size !== assigned.length
  ) {
    throw new Error("Duplicate economic facts");
  }

  const base = sumPoints(armyAllocations.map(({ points }) => points));
  const permanentBonus = sumPoints(armyBonuses.map(({ points }) => points));
  const paidAllowance = sumPoints([base, permanentBonus]);
  const deployedFreeValue = sumPoints(
    assigned.flatMap((award) =>
      award.status === "deployed"
        ? [award.retainedQuantity * award.unitCost]
        : [],
    ),
  );
  const pendingFreeValue = sumPoints(
    assigned.flatMap((award) =>
      award.status === "pending" ? [award.quantity * award.unitCost] : [],
    ),
  );
  const currentCeiling = sumPoints([paidAllowance, deployedFreeValue]);
  const finalCeiling = sumPoints([currentCeiling, pendingFreeValue]);
  const actualPaid =
    actualValue === undefined
      ? undefined
      : pointsAmount(actualValue) - deployedFreeValue;

  return {
    base,
    permanentBonus,
    paidAllowance,
    deployedFreeValue,
    pendingFreeValue,
    currentCeiling,
    finalCeiling,
    actualValue,
    actualPaid,
    remainingPaid:
      actualPaid === undefined ? undefined : paidAllowance - actualPaid,
    reportDiscrepancy:
      actualPaid === undefined
        ? undefined
        : actualPaid < 0
          ? "below-deployed-award-value"
          : actualPaid > paidAllowance
            ? "above-paid-allowance"
            : undefined,
  } as const;
}
