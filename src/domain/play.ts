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
  lifecycleActionSchema,
  reduceLifecycle,
  type Lifecycle,
} from "./lifecycle";
import { replay, type MatchState } from "./match";
import { openObligation, type Obligation } from "./obligations";
import { composeRecruitment, type RecruitmentPermission } from "./recruitment";
import {
  buildWheelPool,
  standardWheelDefinitions,
  wheelDefinitionSchema,
  wheelDefinitionsVersion,
} from "./selection-definitions";
import type { WheelPool } from "./selection";

const id = z.string().min(1);
const unitPrice = z.strictObject({
  id,
  cost: z.int().nonnegative(),
  catalogueVersion: id,
});
const snapshotSchema = z.strictObject({
  version: z.literal("ordinary-v0.3-m3"),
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
export function ordinarySnapshot(): z.infer<typeof snapshotSchema> {
  return {
    version: "ordinary-v0.3-m3",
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
export type PlayState = Omit<MatchState, "status"> & {
  lifecycle: Lifecycle;
  opening?: z.infer<typeof opening>;
  pools: Record<"warriors" | "units", WheelPool>;
  obligations: readonly Obligation[];
  awards: readonly Award[];
  actualValues: Readonly<Record<string, number | undefined>>;
  recruitment: Readonly<Record<string, RecruitmentPermission>>;
  choice?: Choice;
};

export function nextDraw(state: PlayState) {
  if (state.choice || currentRound(state.lifecycle)?.phase !== "preparation")
    return undefined;
  const obligation = state.obligations.find(
    ({ status }) => status === "pending" || status === "in-progress",
  );
  return (
    obligation && {
      obligation,
      pool:
        obligation.poolId === state.pools.warriors.id
          ? state.pools.warriors
          : state.pools.units,
    }
  );
}

function roundObligations(state: PlayState, lifecycle: Lifecycle): PlayState {
  const round = currentRound(lifecycle)!;
  const obligation = (playerId: string, kind: "warriors" | "units") =>
    openObligation({
      id: `round:${round.number}:${kind}:${playerId}`,
      rule: kind === "units" ? "ordinary-loss" : "ordinary-recruitment",
      poolId: state.pools[kind].id,
      recipients: [{ kind: "player", id: playerId }],
      drawCount: 1,
      relationship: { kind: "independent" },
      dependencies: [],
      waiverAllowed: false,
    });
  const obligations = round.priority.map((playerId) =>
    obligation(playerId, "warriors"),
  );
  if (round.number > 1)
    obligations.push(obligation(round.priority[1], "units"));
  return {
    ...state,
    lifecycle,
    obligations,
    recruitment: {},
    choice: undefined,
  };
}

function advancePreparation(state: PlayState): PlayState {
  if (
    state.choice ||
    state.obligations.some(({ status }) => status !== "resolved")
  )
    return state;
  const round = currentRound(state.lifecycle)!;
  return {
    ...state,
    lifecycle: reduceLifecycle(state.lifecycle, {
      type: "finish-preparation",
      roundNumber: round.number,
    }),
  };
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
  const kind = pool.id === state.pools.warriors.id ? "warriors" : "units";
  const entry = draw.pool.entries.find(
    ({ id }) => id === action.candidate.entryId,
  );
  const definition = state.opening?.ruleset.wheels[kind].find(
    ({ id }) => id === action.candidate.entryId,
  );
  if (!entry?.enabled || !definition)
    throw new Error("This outcome is unavailable in the ordinary ruleset.");
  const next: PlayState = {
    ...state,
    pools: { ...state.pools, [kind]: pool },
    obligations: state.obligations.map((value) =>
      value.id === obligation.id ? obligation : value,
    ),
  };
  const playerId = obligation.recipients[0].id;
  const operation = definition.operation;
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
    default:
      throw new Error("This outcome has no ordinary ruleset operation.");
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
      const configured = {
        ...state,
        pools: {
          warriors: buildWheelPool(
            "warriors",
            { milestone: 3 },
            action.ruleset.wheels,
          ),
          units: buildWheelPool(
            "units",
            { milestone: 3 },
            action.ruleset.wheels,
          ),
        },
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
    case "confirm-placement": {
      let lifecycle = reduceLifecycle(state.lifecycle, action);
      if (currentRound(lifecycle)?.phase === "intermission")
        lifecycle = reduceLifecycle(lifecycle, {
          type: "finish-intermission",
          roundNumber: action.roundNumber,
        });
      return {
        ...state,
        lifecycle,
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
    pools: {
      warriors: buildWheelPool("warriors", { milestone: 3 }),
      units: buildWheelPool("units", { milestone: 3 }),
    },
    obligations: [],
    awards: [],
    actualValues: {},
    recruitment: {},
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
