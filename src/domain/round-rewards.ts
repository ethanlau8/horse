import {
  assignAward,
  generateAward,
  type ArmyAssignment,
  type Award,
  type AwardBeneficiary,
  type AwardSource,
} from "./awards";
import { applyPermanentBonus, type AppliedPermanentBonus } from "./effects";
import { reconstructOrdinaryAwards } from "./tactics";

export type RecordedRewardUnit = Readonly<{
  id: string;
  cost: number;
  catalogueVersion: string;
}>;

export type RoundRewardIntent = Readonly<
  | { type: "personal-bonus"; id: string; playerId: string; points: number }
  | { type: "reconstruction"; id: string; playerId: string }
  | { type: "personal-unit"; id: string; playerId: string; unitId: string }
  | { type: "flag-bearers"; id: string }
  | { type: "tank-composition"; id: string }
>;

export type RebuildChoice = Readonly<{
  id: string;
  playerId: string;
  armyId: string;
}>;

type TankOption = RecordedRewardUnit & Readonly<{ quantity: number }>;
export type TankChoice = Readonly<
  {
    id: string;
    sourceId: string;
    playerId: string;
    armyId: string;
    options: readonly [TankOption, TankOption];
  } & ({ status: "pending" } | { status: "resolved"; unitId: string })
>;

const flagBearer = "legacy:flag-bearer";
const daVinciTank = "renaissance:da-vinci-tank";
const tank = "legacy:tank";

function validateAssignments(assignments: readonly ArmyAssignment[]) {
  if (
    assignments.length !== 2 ||
    new Set(assignments.map(({ armyId }) => armyId)).size !== 2 ||
    new Set(assignments.map(({ playerId }) => playerId)).size !== 2 ||
    assignments.some(
      ({ armyId, playerId }) => !armyId.trim() || !playerId.trim(),
    )
  ) {
    throw new Error("Round rewards require two separately owned armies.");
  }
}

function appendAward({
  id,
  awards,
  assignments,
  source,
  beneficiary,
  unit,
  quantity,
}: {
  id: string;
  awards: readonly Award[];
  assignments: readonly ArmyAssignment[];
  source: AwardSource;
  beneficiary: AwardBeneficiary;
  unit: RecordedRewardUnit;
  quantity: number;
}): readonly Award[] {
  if (awards.some((award) => award.id === id))
    throw new Error("This reward has already been attached to an army.");
  const award = generateAward({
    id,
    source,
    beneficiary,
    unit,
    catalogueVersion: unit.catalogueVersion,
    quantity,
    role: "ordinary",
  });
  return [...awards, assignAward(award, assignments, awards)];
}

/** Consume only the round's committed, unapplied intents after resolving ownership changes. */
export function resolveRoundRewards({
  awards: startingAwards,
  bonuses: startingBonuses,
  assignments,
  intents,
  resolveUnit,
  currentAwardIds = new Set(),
}: {
  awards: readonly Award[];
  bonuses: readonly AppliedPermanentBonus[];
  assignments: readonly ArmyAssignment[];
  intents: readonly RoundRewardIntent[];
  resolveUnit: (unitId: string) => RecordedRewardUnit | undefined;
  currentAwardIds?: ReadonlySet<string>;
}) {
  validateAssignments(assignments);
  if (
    new Set(intents.map(({ id }) => id)).size !== intents.length ||
    intents.some(({ id }) => !id.trim())
  )
    throw new Error("Round reward intents require unique identities.");

  function getUnit(unitId: string): RecordedRewardUnit {
    const unit = resolveUnit(unitId);
    if (
      !unit ||
      unit.id !== unitId ||
      !Number.isSafeInteger(unit.cost) ||
      unit.cost < 0 ||
      !unit.catalogueVersion.trim()
    )
      throw new Error(`Missing valid recorded unit data for ${unitId}.`);
    return unit;
  }

  let awards = startingAwards;
  let bonuses = startingBonuses;
  const rebuilds: RebuildChoice[] = [];
  const tankChoices: TankChoice[] = [];

  for (const intent of intents) {
    if (intent.type !== "reconstruction") continue;
    const army = assignments.find(
      ({ playerId }) => playerId === intent.playerId,
    );
    if (!army) throw new Error("The player rebuilding must control one army.");
    if (rebuilds.some(({ armyId }) => armyId === army.armyId))
      throw new Error("An army can rebuild only once in this reward batch.");
    awards = reconstructOrdinaryAwards(awards, army.armyId, currentAwardIds);
    rebuilds.push({
      id: intent.id,
      playerId: intent.playerId,
      armyId: army.armyId,
    });
  }

  for (const intent of intents) {
    switch (intent.type) {
      case "reconstruction":
        break;
      case "personal-bonus":
        bonuses = applyPermanentBonus(
          bonuses,
          { id: intent.id, playerId: intent.playerId, points: intent.points },
          assignments,
        );
        break;
      case "personal-unit":
        awards = appendAward({
          id: intent.id,
          awards,
          assignments,
          source: { type: "selection", id: intent.id },
          beneficiary: { type: "player", id: intent.playerId },
          unit: getUnit(intent.unitId),
          quantity: 1,
        });
        break;
      case "flag-bearers": {
        const unit = getUnit(flagBearer);
        for (const { armyId } of assignments) {
          awards = appendAward({
            id: `${intent.id}:army:${armyId}`,
            awards,
            assignments,
            source: { type: "fixed", id: intent.id },
            beneficiary: { type: "army", id: armyId },
            unit,
            quantity: 3,
          });
        }
        break;
      }
      case "tank-composition": {
        const options = [
          { ...getUnit(daVinciTank), quantity: 3 },
          { ...getUnit(tank), quantity: 2 },
        ] as const;
        for (const { armyId, playerId } of assignments) {
          tankChoices.push({
            id: `${intent.id}:army:${armyId}`,
            sourceId: intent.id,
            playerId,
            armyId,
            options,
            status: "pending",
          });
        }
        break;
      }
    }
  }

  return { awards, bonuses, rebuilds, tankChoices };
}

export function resolveTankChoice(
  state: { awards: readonly Award[]; tankChoices: readonly TankChoice[] },
  {
    choiceId,
    playerId,
    unitId,
  }: { choiceId: string; playerId: string; unitId: string },
) {
  const choice = state.tankChoices.find(({ id }) => id === choiceId);
  if (!choice || choice.playerId !== playerId)
    throw new Error("Only that army's owner can resolve its tank choice.");
  if (choice.status === "resolved") {
    if (choice.unitId === unitId) return state;
    throw new Error("This tank choice has already been resolved.");
  }
  const option = choice.options.find(({ id }) => id === unitId);
  if (!option) throw new Error("Choose one of the offered tank compositions.");
  const awards = appendAward({
    id: choice.id,
    awards: state.awards,
    assignments: [{ armyId: choice.armyId, playerId: choice.playerId }],
    source: { type: "fixed", id: choice.sourceId },
    beneficiary: { type: "army", id: choice.armyId },
    unit: option,
    quantity: option.quantity,
  });
  return {
    awards,
    tankChoices: state.tankChoices.map((current): TankChoice =>
      current.id === choice.id
        ? { ...choice, status: "resolved", unitId }
        : current,
    ),
  };
}
