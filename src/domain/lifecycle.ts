import { z } from "zod";
import { allocateRound, type Allocation } from "./economy";

const identity = z.string().min(1);
const index = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const colorSchema = z.enum(["red", "blue"]);

export const lifecycleActionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("start-match"), firstPlayerId: identity }),
  z.strictObject({ type: z.literal("finish-preparation"), roundNumber: index }),
  z.strictObject({
    type: z.literal("confirm-placement"),
    roundNumber: index,
    armyId: identity,
    operatorPlayerId: identity,
    actualValue: z.int().nonnegative().optional(),
  }),
  z.strictObject({
    type: z.literal("finish-intermission"),
    roundNumber: index,
  }),
  z.strictObject({ type: z.literal("confirm-readiness"), roundNumber: index }),
  z.strictObject({
    type: z.literal("restart-battle"),
    roundNumber: index,
    attemptNumber: index,
  }),
  z.strictObject({
    type: z.literal("report-result"),
    roundNumber: index,
    attemptNumber: index,
    winningColor: colorSchema,
  }),
  z.strictObject({ type: z.literal("start-next-round"), roundNumber: index }),
]);

export type LifecycleAction = z.infer<typeof lifecycleActionSchema>;
export type ArmyColor = z.infer<typeof colorSchema>;
type Pair<T> = readonly [T, T];
export type ArmyOwner = Readonly<{
  armyId: string;
  color: ArmyColor;
  playerId: string;
}>;

export type BattleAttempt = Readonly<{
  number: number;
  ownership: Pair<ArmyOwner>;
  status: "in-progress" | "restarted" | "decisive";
}>;

export type BattleResult = Readonly<{
  attemptNumber: number;
  winningColor: ArmyColor;
  winnerId: string;
  loserId: string;
}>;

export type Round = Readonly<{
  number: number;
  priority: Pair<string>;
  allocations: readonly Allocation[];
  phase:
    | "preparation"
    | "first-placement"
    | "intermission"
    | "second-placement"
    | "readiness"
    | "battle"
    | "result";
  delegated: boolean;
  attempts: readonly BattleAttempt[];
  result?: BattleResult;
}>;

export type Lifecycle = Readonly<{
  playerIds: Pair<string>;
  ownership: Pair<ArmyOwner>;
  allocationPoints?: number;
  rounds: readonly Round[];
}>;

const letters = "HORSE";

export class LifecycleError extends Error {}

export function createLifecycle(input: {
  playerIds: Pair<string>;
  ownership: Pair<ArmyOwner>;
  allocationPoints?: number;
}): Lifecycle {
  const { playerIds, ownership, allocationPoints } = input;
  const [first, second] = ownership;
  if (
    playerIds.some((id) => id.trim() === "") ||
    playerIds[0] === playerIds[1] ||
    first.armyId.trim() === "" ||
    second.armyId.trim() === "" ||
    first.armyId === second.armyId ||
    first.color === second.color ||
    first.playerId === second.playerId ||
    !ownership.every(
      ({ color, playerId }) =>
        colorSchema.safeParse(color).success && playerIds.includes(playerId),
    )
  ) {
    throw new LifecycleError(
      "Two distinct players must each own one colored army.",
    );
  }
  if (
    allocationPoints !== undefined &&
    (!Number.isSafeInteger(allocationPoints) || allocationPoints < 0)
  )
    throw new LifecycleError("Allocation must be a nonnegative whole number.");

  return {
    playerIds: [...playerIds],
    ownership: [{ ...first }, { ...second }],
    allocationPoints,
    rounds: [],
  };
}

export function currentRound(state: Lifecycle): Round | undefined {
  return state.rounds.at(-1);
}

export function scoreFor(state: Lifecycle, playerId: string) {
  if (!state.playerIds.includes(playerId))
    throw new LifecycleError("Unknown player.");
  let losses = 0;
  let wins = 0;
  let lossStreak = 0;
  for (const { result } of state.rounds) {
    if (result?.loserId === playerId) {
      losses++;
      lossStreak++;
    } else if (result?.winnerId === playerId) {
      wins++;
      lossStreak = 0;
    }
  }
  return { losses, wins, lossStreak, letters: letters.slice(0, losses) };
}

export function matchWinner(state: Lifecycle): string | undefined {
  const result = currentRound(state)?.result;
  if (result && scoreFor(state, result.loserId).losses === letters.length) {
    return result.winnerId;
  }
}

function opponent(state: Lifecycle, playerId: string): string {
  const other = state.playerIds.find((id) => id !== playerId);
  if (!state.playerIds.includes(playerId) || other === undefined)
    throw new LifecycleError("Unknown player.");
  return other;
}

export function placementFor(state: Lifecycle, armyId: string) {
  const army = state.ownership.find((candidate) => candidate.armyId === armyId);
  if (!army) throw new LifecycleError("Unknown army.");
  const round = currentRound(state);
  const position = round?.priority[0] === army.playerId ? "first" : "second";

  return {
    ownerPlayerId: army.playerId,
    operatorPlayerId: round?.delegated
      ? opponent(state, army.playerId)
      : army.playerId,
    ordinaryPlacement:
      round?.phase === `${position}-placement` ? "open" : "locked",
    existingUnits: "locked",
  } as const;
}

// The coordinator applies committed effects before ordinary placement opens.
export function exchangeArmies(state: Lifecycle): Lifecycle {
  requirePhase(currentRound(state), "preparation");
  const [first, second] = state.ownership;
  return {
    ...state,
    ownership: [
      { ...first, playerId: second.playerId },
      { ...second, playerId: first.playerId },
    ],
  };
}

export function delegatePlacement(state: Lifecycle): Lifecycle {
  const round = currentRound(state);
  requirePhase(round, "preparation");
  return round.delegated
    ? state
    : replaceRound(state, { ...round, delegated: true });
}

function requirePhase(
  round: Round | undefined,
  phase: Round["phase"],
): asserts round is Round {
  if (round?.phase !== phase)
    throw new LifecycleError(`Expected ${phase} phase.`);
}

function replaceRound(state: Lifecycle, round: Round): Lifecycle {
  return { ...state, rounds: [...state.rounds.slice(0, -1), round] };
}

function openRound(state: Lifecycle, firstPlayerId: string): Lifecycle {
  const number = state.rounds.length + 1;
  const [first, second] = state.ownership;
  const allocations = allocateRound(
    [],
    number,
    [first.armyId, second.armyId],
    state.allocationPoints,
  );
  const round: Round = {
    number,
    priority: [firstPlayerId, opponent(state, firstPlayerId)],
    allocations,
    phase: "preparation",
    delegated: false,
    attempts: [],
  };
  return { ...state, rounds: [...state.rounds, round] };
}

function newAttempt(number: number, ownership: Pair<ArmyOwner>): BattleAttempt {
  return {
    number,
    ownership: [{ ...ownership[0] }, { ...ownership[1] }],
    status: "in-progress",
  };
}

export function reduceLifecycle(
  state: Lifecycle,
  action: LifecycleAction,
): Lifecycle {
  const round = currentRound(state);
  if (matchWinner(state))
    throw new LifecycleError("The match is already complete.");

  if (action.type === "start-match") {
    if (round) throw new LifecycleError("The match has already started.");
    return openRound(state, action.firstPlayerId);
  }
  if (!round || action.roundNumber !== round.number)
    throw new LifecycleError("This action does not target the current round.");

  switch (action.type) {
    case "finish-preparation":
      requirePhase(round, "preparation");
      return replaceRound(state, { ...round, phase: "first-placement" });
    case "confirm-placement": {
      const { ordinaryPlacement, operatorPlayerId } = placementFor(
        state,
        action.armyId,
      );
      if (
        ordinaryPlacement !== "open" ||
        operatorPlayerId !== action.operatorPlayerId
      )
        throw new LifecycleError(
          "Placement must be open and confirmed by its operator.",
        );
      return replaceRound(state, {
        ...round,
        phase: round.phase === "first-placement" ? "intermission" : "readiness",
      });
    }
    case "finish-intermission":
      requirePhase(round, "intermission");
      return replaceRound(state, { ...round, phase: "second-placement" });
    case "confirm-readiness":
      requirePhase(round, "readiness");
      return replaceRound(state, {
        ...round,
        phase: "battle",
        attempts: [newAttempt(1, state.ownership)],
      });
    case "restart-battle":
    case "report-result": {
      requirePhase(round, "battle");
      const attempt = round.attempts.at(-1);
      if (
        attempt?.status !== "in-progress" ||
        attempt.number !== action.attemptNumber
      )
        throw new LifecycleError(
          "This action does not target the current battle attempt.",
        );
      const priorAttempts = round.attempts.slice(0, -1);
      if (action.type === "restart-battle") {
        return replaceRound(state, {
          ...round,
          attempts: [
            ...priorAttempts,
            { ...attempt, status: "restarted" },
            newAttempt(attempt.number + 1, attempt.ownership),
          ],
        });
      }
      const winner = attempt.ownership.find(
        (army) => army.color === action.winningColor,
      );
      if (!winner) throw new LifecycleError("Unknown winning army color.");
      return replaceRound(state, {
        ...round,
        phase: "result",
        attempts: [...priorAttempts, { ...attempt, status: "decisive" }],
        result: {
          attemptNumber: attempt.number,
          winningColor: action.winningColor,
          winnerId: winner.playerId,
          loserId: opponent(state, winner.playerId),
        },
      });
    }
    case "start-next-round":
      requirePhase(round, "result");
      if (!round.result)
        throw new LifecycleError("The prior round has no decisive result.");
      return openRound(state, round.result.winnerId);
  }
}
