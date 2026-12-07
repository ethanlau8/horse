import { removeAwardUnits, type Award } from "./awards";
import { currentRound, type Lifecycle } from "./lifecycle";

export type Deletion = Readonly<{
  id: string;
  beneficiaryId: string;
  roundNumber: number;
}>;
export type DeletionReport =
  | { type: "paid-unit" }
  | { type: "free-unit"; awardId: string }
  | { type: "no-legal-target" };

export function resolveEnemyDeletion(
  lifecycle: Lifecycle,
  awards: readonly Award[],
  selection: Deletion,
  report: DeletionReport,
  kingMode: boolean,
) {
  const round = currentRound(lifecycle);
  if (
    round?.number !== selection.roundNumber ||
    round.phase !== "intermission" ||
    round.priority[1] !== selection.beneficiaryId
  )
    throw new Error(
      "Enemy deletion is due after the opposing placement and before the beneficiary places.",
    );
  const army = lifecycle.ownership.find(
    ({ playerId }) => playerId === round.priority[0],
  );
  if (!army) throw new Error("The opposing army is unassigned.");
  if (report.type !== "free-unit")
    return { targetArmyId: army.armyId, awards, report };
  const award = awards.find(({ id }) => id === report.awardId);
  if (
    award?.status !== "deployed" ||
    award.armyId !== army.armyId ||
    (kingMode && award.role === "designated-leader")
  )
    throw new Error("That free unit is not a legal deletion target.");
  return {
    targetArmyId: army.armyId,
    awards: awards.map((item) =>
      item.id === award.id ? removeAwardUnits(award, 1) : item,
    ),
    report,
  };
}

export function reconstructOrdinaryAwards(
  awards: readonly Award[],
  armyId: string,
  currentAwardIds: ReadonlySet<string>,
) {
  return awards.map((award) => {
    if (
      award.status !== "deployed" ||
      award.armyId !== armyId ||
      currentAwardIds.has(award.id)
    )
      return award;
    if (award.role === "designated-leader")
      throw new Error(
        "Reconstruction with a designation requires king-aware asset resolution.",
      );
    return removeAwardUnits(award, award.retainedQuantity);
  });
}
