import { z } from "zod";
import { assignAward, deployAward, generateAward, type Award } from "./awards";
import { applyCandidate, candidateSchema } from "./candidate";
import {
  referenceCatalogue,
  standardFactionSchema,
  standardFactions,
} from "./catalogue";
import {
  createLifecycle,
  currentRound,
  delegatePlacement,
  exchangeArmies,
  lifecycleActionSchema,
  matchWinner,
  placementFor,
  reduceLifecycle,
  type Lifecycle,
} from "./lifecycle";
import { replay, type MatchState } from "./match";
import { canDraw, waiveObligation, type Obligation } from "./obligations";
import {
  activePhysics,
  activatePhysics,
  canSelectSecretAccess,
  hasSecretAccess,
  initialEffects,
  openEffectsRound,
  scheduleNextRoundEffect,
  PHYSICS_MODIFIERS,
  scoreEffectsRound,
  selectSecretAccess,
  type AppliedPermanentBonus,
  type MatchEffects,
} from "./effects";
import {
  addExtraUnitDraws,
  addWackyReferral,
  replaceWarriorsForReconstruction,
  roundDraws,
} from "./round-draws";
import {
  resolveRoundRewards,
  resolveTankChoice,
  type RoundRewardIntent,
} from "./round-rewards";
import { resolveEnemyDeletion, type Deletion } from "./tactics";
import { composeRecruitment, type RecruitmentPermission } from "./recruitment";
import {
  buildWheelPool,
  standardWheelDefinitions,
  wheelDefinitionSchema,
  wheelDefinitionsVersion,
  wheelContextualExclusions,
} from "./selection-definitions";
import type { WheelKind, WheelPool } from "./selection";

const id = z.string().min(1);
const unitPrice = z.strictObject({
  id,
  cost: z.int().nonnegative(),
  catalogueVersion: id,
});
const snapshotSchema = z.strictObject({
  version: z.enum(["ordinary-v0.3-m3", "events-v0.3-m4"]),
  supportsBugDlc: z.boolean().optional(),
  roundSequence: z.literal("sequential").optional(),
  wheelDefinitionsVersion: id,
  wheels: z.strictObject({
    warriors: z.array(wheelDefinitionSchema),
    units: z.array(wheelDefinitionSchema),
    losers: z.array(wheelDefinitionSchema),
    wacky: z.array(wheelDefinitionSchema),
    leaders: z.array(wheelDefinitionSchema),
  }),
  units: z.array(unitPrice),
});
export function ordinarySnapshot(
  advanced = false,
  supportsBugDlc = false,
  roundSequence?: "sequential",
): z.infer<typeof snapshotSchema> {
  return {
    version: advanced ? "events-v0.3-m4" : "ordinary-v0.3-m3",
    supportsBugDlc: advanced && supportsBugDlc ? true : undefined,
    ...(roundSequence && { roundSequence }),
    wheelDefinitionsVersion,
    wheels: standardWheelDefinitions,
    units: referenceCatalogue.units.map(({ id, cost }) => ({
      id,
      cost,
      catalogueVersion: referenceCatalogue.version,
    })),
  };
}
const opening = z.strictObject({
  type: z.literal("opening-resolved"),
  method: z.enum(["manual", "coin", "dice"]),
  firstPlayerId: id,
  ruleset: snapshotSchema,
  rolls: z
    .array(z.tuple([z.int().min(1).max(6), z.int().min(1).max(6)]))
    .optional(),
});
const playActionSchema = z.union([
  opening,
  lifecycleActionSchema,
  z.strictObject({
    type: z.literal("faction-chosen"),
    faction: standardFactionSchema,
  }),
  z.strictObject({
    type: z.literal("candidate-confirmed"),
    candidate: candidateSchema,
    unit: unitPrice.optional(),
  }),
  z.strictObject({ type: z.literal("waive-comeback"), obligationId: id }),
  z.strictObject({
    type: z.literal("confirm-supplement"),
    operatorPlayerId: id,
  }),
  z.strictObject({
    type: z.literal("rebuild-factions"),
    selectionId: id,
    factions: z.tuple([standardFactionSchema, standardFactionSchema]),
  }),
  z.strictObject({ type: z.literal("tank-choice"), choiceId: id, unitId: id }),
  z.strictObject({
    type: z.literal("boundary-acknowledged"),
    instructionId: id,
  }),
  z.strictObject({
    type: z.literal("deletion-confirmed"),
    selectionId: id,
    report: z.discriminatedUnion("type", [
      z.strictObject({ type: z.literal("paid-unit") }),
      z.strictObject({ type: z.literal("no-legal-target") }),
      z.strictObject({ type: z.literal("free-unit"), awardId: id }),
    ]),
  }),
]);
export type PlayAction = z.infer<typeof playActionSchema>;
export const playEventSchema = z.strictObject({
  type: z.literal("match-played"),
  id: z.uuid(),
  commandId: z.uuid(),
  matchId: z.uuid(),
  sequence: z.int().min(2),
  payload: playActionSchema,
});

type Choice = { playerId: string; chooserId: string };
type PlayWheel = Exclude<WheelKind, "leaders">;
const playWheels = ["warriors", "units", "losers", "wacky"] as const;
type RewardResult = ReturnType<typeof resolveRoundRewards>;
type SpecialRound = {
  rewards: readonly RoundRewardIntent[];
  effects: readonly { id: string; type: "switch" | "delegate" | "boundary" }[];
  settled: boolean;
  rebuilds: RewardResult["rebuilds"];
  rebuildingArmyIds: readonly string[];
  tankChoices: Readonly<RewardResult["tankChoices"]>;
  boundaries: readonly string[];
  deletion?: Deletion;
  qualifyingLosses?: readonly [number, number];
};
const freshSpecial = (): SpecialRound => ({
  rewards: [],
  effects: [],
  settled: false,
  rebuilds: [],
  rebuildingArmyIds: [],
  tankChoices: [],
  boundaries: [],
});
export type PlayState = Omit<MatchState, "status"> & {
  lifecycle: Lifecycle;
  opening?: z.infer<typeof opening>;
  pools: Record<PlayWheel, WheelPool>;
  obligations: readonly Obligation[];
  awards: readonly Award[];
  actualValues: Readonly<Record<string, number | undefined>>;
  recruitment: Readonly<Record<string, RecruitmentPermission>>;
  choice?: Choice;
  effects: MatchEffects;
  bonuses: readonly AppliedPermanentBonus[];
  usedLossRounds: readonly number[];
  special: SpecialRound;
};

function poolMap(ruleset?: z.infer<typeof snapshotSchema>): PlayState["pools"] {
  const setup = {
    milestone:
      ruleset?.version === "events-v0.3-m4" ? (4 as const) : (3 as const),
    supportsBugDlc: ruleset?.supportsBugDlc,
  };
  return {
    warriors: buildWheelPool("warriors", setup, ruleset?.wheels),
    units: buildWheelPool("units", setup, ruleset?.wheels),
    losers: buildWheelPool("losers", setup, ruleset?.wheels),
    wacky: buildWheelPool("wacky", setup, ruleset?.wheels),
  };
}

function isSequential(state: PlayState) {
  return state.opening?.ruleset.roundSequence === "sequential";
}

function drawingPlayer(state: PlayState) {
  const round = currentRound(state.lifecycle);
  return round?.priority[round.phase === "intermission" ? 1 : 0];
}

function eligibleTurnObligations(state: PlayState) {
  if (!isSequential(state)) return state.obligations;
  const player = drawingPlayer(state);
  return state.obligations.filter(({ recipients }) =>
    recipients.some(({ kind, id }) => kind === "player" && id === player),
  );
}

function hasPreparationSteps(state: PlayState) {
  return (
    state.special.boundaries.length > 0 ||
    state.special.rebuilds.length > 0 ||
    state.special.tankChoices.some(({ status }) => status === "pending")
  );
}

/** Pending awards for the locked army after the second player's selections. */
export function pendingSupplement(state: PlayState) {
  const round = currentRound(state.lifecycle);
  if (
    !isSequential(state) ||
    round?.phase !== "intermission" ||
    !state.special.settled ||
    hasPreparationSteps(state)
  )
    return undefined;
  const army = state.lifecycle.ownership.find(
    ({ playerId }) => playerId === round.priority[0],
  );
  if (!army) throw new Error("The first player has no assigned army.");
  const awards = state.awards.filter(
    (award) => award.status === "pending" && award.armyId === army.armyId,
  );
  return awards.length
    ? { army, awards, ...placementFor(state.lifecycle, army.armyId) }
    : undefined;
}

export function nextDraw(state: PlayState) {
  const phase = currentRound(state.lifecycle)?.phase;
  if (
    state.choice ||
    state.special.boundaries.length ||
    (phase !== "preparation" &&
      !(phase === "intermission" && isSequential(state)))
  )
    return undefined;
  const obligation = eligibleTurnObligations(state).find((item) =>
    canDraw(item, state.obligations, !!matchWinner(state.lifecycle)),
  );
  const kind =
    obligation &&
    playWheels.find((wheel) => state.pools[wheel].id === obligation.poolId);
  if (!obligation || !kind) return undefined;
  const definitions = state.opening?.ruleset.wheels[kind] ?? [];
  return {
    obligation,
    kind,
    pool: state.pools[kind],
    context: {
      excludedEntryIds: wheelContextualExclusions(definitions, {
        secretPermissionActiveOrScheduled: !canSelectSecretAccess(
          state.effects,
        ),
      }),
    },
  };
}

function roundObligations(state: PlayState, lifecycle: Lifecycle): PlayState {
  const { activated, state: effects } = openEffectsRound(
    state.effects,
    currentRound(lifecycle)!.number,
  );
  const boundaries: string[] = [];
  for (const effect of activated) {
    if (effect.kind === "switch") lifecycle = exchangeArmies(lifecycle);
    else if (effect.kind === "delegation")
      lifecycle = delegatePlacement(lifecycle);
    else if (effect.kind === "boundary") boundaries.push(effect.id);
  }
  const { obligations, qualifyingLosses } = roundDraws(
    lifecycle,
    (kind) => state.pools[kind].id,
    new Set(state.usedLossRounds),
    state.opening?.ruleset.version === "events-v0.3-m4",
  );
  return {
    ...state,
    lifecycle,
    obligations,
    recruitment: {},
    choice: undefined,
    effects,
    special: { ...freshSpecial(), qualifyingLosses, boundaries },
  };
}

function advancePreparation(state: PlayState): PlayState {
  if (
    state.choice ||
    eligibleTurnObligations(state).some(
      ({ status }) => !["resolved", "waived", "superseded"].includes(status),
    )
  )
    return state;
  const settled = settleSpecial(state);
  if (hasPreparationSteps(settled)) return settled;
  const round = currentRound(settled.lifecycle)!;
  if (
    round.phase === "intermission" &&
    (pendingSupplement(settled) || settled.special.deletion)
  )
    return settled;
  return {
    ...settled,
    lifecycle: reduceLifecycle(settled.lifecycle, {
      type:
        round.phase === "intermission"
          ? "finish-intermission"
          : "finish-preparation",
      roundNumber: round.number,
    }),
  };
}

function settleSpecial(state: PlayState): PlayState {
  if (state.special.settled) return state;
  let lifecycle = state.lifecycle;
  const boundaries = [...state.special.boundaries];
  for (const effect of state.special.effects) {
    if (effect.type === "switch") lifecycle = exchangeArmies(lifecycle);
    else if (effect.type === "delegate")
      lifecycle = delegatePlacement(lifecycle);
    else boundaries.push(effect.id);
  }
  const finalRewards = resolveRoundRewards({
    awards: state.awards,
    bonuses: state.bonuses,
    assignments: lifecycle.ownership,
    intents: state.special.rewards,
    resolveUnit: (id) =>
      state.opening?.ruleset.units.find((unit) => unit.id === id),
  });
  const actualValues = { ...state.actualValues };
  for (const { armyId } of finalRewards.rebuilds) delete actualValues[armyId];
  const recruitment = Object.fromEntries(
    Object.entries(state.recruitment).map(([playerId, permission]) => [
      playerId,
      hasSecretAccess(state.effects)
        ? {
            ...permission,
            additiveFactions: [
              ...new Set([...permission.additiveFactions, "Secret" as const]),
            ],
          }
        : permission,
    ]),
  );
  return {
    ...state,
    lifecycle,
    actualValues,
    recruitment,
    awards: finalRewards.awards,
    bonuses: finalRewards.bonuses,
    special: {
      ...state.special,
      settled: true,
      rebuilds: finalRewards.rebuilds,
      rebuildingArmyIds: [
        ...state.special.rebuildingArmyIds,
        ...finalRewards.rebuilds.map(({ armyId }) => armyId),
      ],
      tankChoices: finalRewards.tankChoices,
      boundaries,
    },
  };
}

function appendReward(state: PlayState, reward: RoundRewardIntent) {
  return advancePreparation({
    ...state,
    special: { ...state.special, rewards: [...state.special.rewards, reward] },
  });
}

function confirmCandidate(
  state: PlayState,
  action: Extract<PlayAction, { type: "candidate-confirmed" }>,
): PlayState {
  const draw = nextDraw(state);
  if (!draw) throw new Error("There is no draw awaiting confirmation.");
  const { obligation, pool } = applyCandidate(
    draw.obligation,
    draw.pool,
    action.candidate,
  );
  if (draw.context.excludedEntryIds.includes(action.candidate.entryId))
    throw new Error("The selected outcome is no longer eligible.");
  const { kind } = draw;
  const entry = draw.pool.entries.find(
    ({ id }) => id === action.candidate.entryId,
  );
  const definition = state.opening?.ruleset.wheels[kind].find(
    ({ id }) => id === action.candidate.entryId,
  );
  if (!entry?.enabled || !definition)
    throw new Error("This outcome is unavailable in this ruleset.");
  const next: PlayState = {
    ...state,
    pools: { ...state.pools, [kind]: pool },
    obligations: state.obligations.map((value) =>
      value.id === obligation.id ? obligation : value,
    ),
    usedLossRounds:
      obligation.rule === "comeback" && state.special.qualifyingLosses
        ? [...state.usedLossRounds, ...state.special.qualifyingLosses]
        : state.usedLossRounds,
  };
  const playerId = obligation.recipients[0].id;
  const operation = definition.operation;
  const id = action.candidate.id;
  const number = currentRound(state.lifecycle)!.number;
  const poolFor = (kind: PlayWheel) => state.pools[kind].id;
  let permission: RecruitmentPermission;
  switch (operation.type) {
    case "select-unit": {
      const recorded = state.opening?.ruleset.units.find(
        (unit) => unit.id === operation.unitId,
      );
      if (
        !action.unit ||
        !recorded ||
        action.unit.id !== recorded.id ||
        action.unit.cost !== recorded.cost ||
        action.unit.catalogueVersion !== recorded.catalogueVersion
      )
        throw new Error("The selected award is missing its recorded price.");
      if (state.opening?.ruleset.version === "events-v0.3-m4")
        return appendReward(next, {
          type: "personal-unit",
          id,
          playerId,
          unitId: recorded.id,
        });
      const award = generateAward({
        id: action.candidate.id,
        source: { type: "selection", id: action.candidate.id },
        beneficiary: { type: "player", id: playerId },
        quantity: 1,
        role: "ordinary",
        catalogueVersion: action.unit.catalogueVersion,
        unit: action.unit,
      });
      return advancePreparation({
        ...next,
        awards: [
          ...next.awards,
          assignAward(award, next.lifecycle.ownership, next.awards),
        ],
      });
    }
    case "recruit-faction":
      permission = composeRecruitment({
        type: "faction",
        faction: operation.faction,
      });
      break;
    case "recruit-cost":
      if (operation.cost !== 250)
        throw new Error(
          "This ruleset requires the recorded 250 PTS threshold.",
        );
      permission = composeRecruitment({
        type: "filtered-standard",
        predicate:
          operation.operator === "at-least" ? "at-least-250" : "at-most-250",
      });
      break;
    case "recruit-combat":
      permission = composeRecruitment({
        type: "filtered-standard",
        predicate: operation.classification,
      });
      break;
    case "choose-factions": {
      const chooserId =
        operation.chooser === "owner"
          ? playerId
          : next.lifecycle.playerIds.find((id) => id !== playerId)!;
      return { ...next, choice: { playerId, chooserId } };
    }
    case "request-wacky":
      return {
        ...next,
        obligations: addWackyReferral(next.obligations, obligation, poolFor),
      };
    case "request-units": {
      if (operation.count !== 5)
        throw new Error("A comeback grants five additional unit draws.");
      return {
        ...next,
        obligations: addExtraUnitDraws(next.obligations, obligation, poolFor),
      };
    }
    case "grant-bonus":
      return appendReward(next, {
        type: "personal-bonus",
        id,
        playerId,
        points: operation.points,
      });
    case "reconstruct": {
      if (operation.variant !== "pick-two")
        throw new Error("This reconstruction variant is unavailable.");
      return appendReward(
        {
          ...next,
          obligations: replaceWarriorsForReconstruction(
            next.obligations,
            obligation,
          ),
        },
        { type: "reconstruction", id, playerId },
      );
    }
    case "delete-enemy":
      return advancePreparation({
        ...next,
        special: {
          ...next.special,
          deletion: { id, beneficiaryId: playerId, roundNumber: number },
        },
      });
    case "switch-armies":
    case "delegate-placement":
    case "rotate-boundary": {
      if (currentRound(next.lifecycle)?.phase === "intermission") {
        const kind =
          operation.type === "switch-armies"
            ? "switch"
            : operation.type === "delegate-placement"
              ? "delegation"
              : "boundary";
        return advancePreparation({
          ...next,
          effects: scheduleNextRoundEffect(next.effects, {
            id,
            roundNumber: number,
            kind,
          }),
        });
      }
      const type =
        operation.type === "switch-armies"
          ? "switch"
          : operation.type === "delegate-placement"
            ? "delegate"
            : "boundary";
      return advancePreparation({
        ...next,
        special: {
          ...next.special,
          effects: [...next.special.effects, { id, type }],
        },
      });
    }
    case "grant-secret-permission":
      return advancePreparation({
        ...next,
        effects: selectSecretAccess(next.effects, {
          id,
          roundNumber: number,
          afterFirstSequentialPlacement:
            currentRound(next.lifecycle)?.phase === "intermission",
        }),
      });
    case "activate-physics":
      return advancePreparation({
        ...next,
        effects: activatePhysics(next.effects, {
          id,
          kind: operation.modifier,
          supported: next.opening?.ruleset.supportsBugDlc
            ? PHYSICS_MODIFIERS
            : [],
        }),
      });
    case "award-units": {
      if (operation.unitId !== "legacy:flag-bearer" || operation.count !== 3)
        throw new Error("Unsupported fixed award definition.");
      return appendReward(next, { type: "flag-bearers", id });
    }
    case "choose-unit-award": {
      const [daVinci, tank] = operation.choices;
      if (
        daVinci.unitId !== "renaissance:da-vinci-tank" ||
        daVinci.count !== 3 ||
        tank.unitId !== "legacy:tank" ||
        tank.count !== 2
      )
        throw new Error("Unsupported tank composition definition.");
      return appendReward(next, { type: "tank-composition", id });
    }
    default:
      throw new Error("This outcome requires a later ruleset operation.");
  }
  return advancePreparation({
    ...next,
    recruitment: { ...next.recruitment, [playerId]: permission },
  });
}

function reducePlay(state: PlayState, action: PlayAction): PlayState {
  switch (action.type) {
    case "opening-resolved": {
      const lastRoll = action.rolls?.at(-1);
      if (
        action.method === "dice" &&
        (!lastRoll ||
          lastRoll[0] === lastRoll[1] ||
          action.rolls!.slice(0, -1).some(([left, right]) => left !== right) ||
          state.lifecycle.playerIds[lastRoll[0] > lastRoll[1] ? 0 : 1] !==
            action.firstPlayerId)
      )
        throw new Error("Opening dice do not match the recorded priority.");
      if (action.method !== "dice" && action.rolls)
        throw new Error("Only dice initiative stores dice rolls.");
      const configured: PlayState = {
        ...state,
        pools: poolMap(action.ruleset),
        opening: action,
      };
      return {
        ...roundObligations(
          configured,
          reduceLifecycle(state.lifecycle, {
            type: "start-match",
            firstPlayerId: action.firstPlayerId,
          }),
        ),
        opening: action,
      };
    }
    case "candidate-confirmed":
      return confirmCandidate(state, action);
    case "waive-comeback": {
      const draw = nextDraw(state);
      if (
        draw?.obligation.id !== action.obligationId ||
        draw.obligation.rule !== "comeback" ||
        !state.special.qualifyingLosses
      )
        throw new Error("That comeback is not awaiting resolution.");
      const waived = waiveObligation(draw.obligation);
      return advancePreparation({
        ...state,
        usedLossRounds: [
          ...state.usedLossRounds,
          ...state.special.qualifyingLosses,
        ],
        obligations: state.obligations.map((obligation) =>
          obligation.id === waived.id ? waived : obligation,
        ),
      });
    }
    case "rebuild-factions": {
      const rebuild = state.special.rebuilds[0];
      if (!rebuild || rebuild.id !== action.selectionId)
        throw new Error(
          "That reconstruction is not awaiting a faction choice.",
        );
      return advancePreparation({
        ...state,
        special: {
          ...state.special,
          rebuilds: state.special.rebuilds.slice(1),
        },
        recruitment: {
          ...state.recruitment,
          [rebuild.playerId]: composeRecruitment(
            { type: "choice", count: 2, factions: action.factions },
            hasSecretAccess(state.effects) ? ["Secret"] : [],
          ),
        },
      });
    }
    case "tank-choice": {
      const choice = state.special.tankChoices.find(
        ({ status }) => status === "pending",
      );
      if (!choice || choice.id !== action.choiceId)
        throw new Error("That army is not awaiting a tank choice.");
      const { awards, tankChoices } = resolveTankChoice(
        { awards: state.awards, tankChoices: state.special.tankChoices },
        {
          choiceId: choice.id,
          playerId: choice.playerId,
          unitId: action.unitId,
        },
      );
      return advancePreparation({
        ...state,
        awards,
        special: { ...state.special, tankChoices },
      });
    }
    case "boundary-acknowledged": {
      if (state.special.boundaries[0] !== action.instructionId)
        throw new Error("That boundary instruction is not pending.");
      return advancePreparation({
        ...state,
        special: {
          ...state.special,
          boundaries: state.special.boundaries.slice(1),
        },
      });
    }
    case "deletion-confirmed": {
      const pending = state.special.deletion;
      if (
        !pending ||
        pending.id !== action.selectionId ||
        pendingSupplement(state) ||
        !state.special.settled ||
        hasPreparationSteps(state)
      )
        throw new Error("That deletion is not pending.");
      const { awards, targetArmyId } = resolveEnemyDeletion(
        state.lifecycle,
        state.awards,
        pending,
        action.report,
        false,
      );
      const actualValues = { ...state.actualValues };
      if (action.report.type !== "no-legal-target")
        delete actualValues[targetArmyId];
      return {
        ...state,
        awards,
        actualValues,
        special: { ...state.special, deletion: undefined },
        lifecycle: reduceLifecycle(state.lifecycle, {
          type: "finish-intermission",
          roundNumber: pending.roundNumber,
        }),
      };
    }
    case "faction-chosen": {
      if (!state.choice) throw new Error("No faction choice is pending.");
      return advancePreparation({
        ...state,
        choice: undefined,
        recruitment: {
          ...state.recruitment,
          [state.choice.playerId]: composeRecruitment({
            type: "choice",
            count: 1,
            factions: [action.faction],
          }),
        },
      });
    }
    case "start-next-round":
      return roundObligations(state, reduceLifecycle(state.lifecycle, action));
    case "confirm-supplement": {
      const supplement = pendingSupplement(state);
      if (
        !supplement ||
        supplement.operatorPlayerId !== action.operatorPlayerId
      )
        throw new Error(
          "Only the assigned operator can confirm supplemental placement.",
        );
      const ids = new Set(supplement.awards.map(({ id }) => id));
      return advancePreparation({
        ...state,
        actualValues: {
          ...state.actualValues,
          [supplement.army.armyId]: undefined,
        },
        awards: state.awards.map((award) =>
          ids.has(award.id) ? deployAward(award) : award,
        ),
      });
    }
    case "confirm-placement": {
      let lifecycle = reduceLifecycle(state.lifecycle, action);
      const firstPlacementComplete =
        currentRound(lifecycle)?.phase === "intermission";
      if (
        firstPlacementComplete &&
        !isSequential(state) &&
        !state.special.deletion
      )
        lifecycle = reduceLifecycle(lifecycle, {
          type: "finish-intermission",
          roundNumber: action.roundNumber,
        });
      return {
        ...state,
        lifecycle,
        special:
          firstPlacementComplete && isSequential(state)
            ? {
                ...state.special,
                settled: false,
                rewards: [],
                effects: [],
                tankChoices: [],
              }
            : state.special,
        actualValues: {
          ...state.actualValues,
          [action.armyId]: action.actualValue,
        },
        awards: state.awards.map((award) =>
          award.status === "pending" && award.armyId === action.armyId
            ? deployAward(award)
            : award,
        ),
      };
    }
    case "start-match":
    case "finish-preparation":
    case "finish-intermission":
      throw new Error("This action is controlled by progression.");
    case "report-result": {
      const lifecycle = reduceLifecycle(state.lifecycle, action);
      return {
        ...state,
        lifecycle,
        effects: scoreEffectsRound(
          state.effects,
          action.roundNumber,
          !!matchWinner(lifecycle),
        ),
      };
    }
    default:
      return { ...state, lifecycle: reduceLifecycle(state.lifecycle, action) };
  }
}

export function replayPlay(history: unknown[]): PlayState {
  const match = replay(history.slice(0, 1));
  let state: PlayState = {
    ...match,
    lifecycle: createLifecycle({
      playerIds: [match.players[0].id, match.players[1].id],
      ownership: [
        {
          armyId: match.armies[0].id,
          color: "red",
          playerId: match.armies[0].playerId,
        },
        {
          armyId: match.armies[1].id,
          color: "blue",
          playerId: match.armies[1].playerId,
        },
      ],
    }),
    pools: poolMap(),
    obligations: [],
    awards: [],
    actualValues: {},
    recruitment: {},
    effects: initialEffects(),
    bonuses: [],
    usedLossRounds: [],
    special: freshSpecial(),
  };
  const commandIds = new Set([
    z.object({ commandId: z.uuid() }).parse(history[0]).commandId,
  ]);
  for (const entry of history.slice(1)) {
    const event = playEventSchema.parse(entry);
    if (
      event.matchId !== state.id ||
      event.id !== event.commandId ||
      commandIds.has(event.commandId) ||
      event.sequence !== state.revision + 1
    )
      throw new Error("Match history is out of order.");
    commandIds.add(event.commandId);
    state = { ...reducePlay(state, event.payload), revision: event.sequence };
  }
  return state;
}

export function recordedUnit(
  state: PlayState,
  candidate: z.infer<typeof candidateSchema>,
) {
  return state.opening?.ruleset.units.find(
    ({ id }) => id === candidate.entryId,
  );
}

export { standardFactions };

export const physicsForBattle = (state: PlayState) =>
  activePhysics(state.effects);
