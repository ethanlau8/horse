import { describe, expect, it } from "vitest";
import {
  createLifecycle,
  currentRound,
  delegatePlacement,
  exchangeArmies,
  lifecycleActionSchema,
  matchWinner,
  placementFor,
  reduceLifecycle,
  scoreFor,
  type ArmyColor,
  type Lifecycle,
} from "../src/domain/lifecycle";

const genesis = () =>
  createLifecycle({
    playerIds: ["alice", "bob"],
    ownership: [
      { armyId: "red-army", color: "red", playerId: "alice" },
      { armyId: "blue-army", color: "blue", playerId: "bob" },
    ],
  });

function ready(state: Lifecycle): Lifecycle {
  const round = currentRound(state)!;
  const roundNumber = round.number;
  const place = (current: Lifecycle, playerId: string) => {
    const army = current.ownership.find(
      (owner) => owner.playerId === playerId,
    )!;
    return reduceLifecycle(current, {
      type: "confirm-placement",
      roundNumber,
      armyId: army.armyId,
      operatorPlayerId: placementFor(current, army.armyId).operatorPlayerId,
    });
  };
  let next = reduceLifecycle(state, {
    type: "finish-preparation",
    roundNumber,
  });
  next = place(next, round.priority[0]);
  next = reduceLifecycle(next, { type: "finish-intermission", roundNumber });
  next = place(next, round.priority[1]);
  return reduceLifecycle(next, { type: "confirm-readiness", roundNumber });
}

const start = (state = genesis(), firstPlayerId = "alice") =>
  reduceLifecycle(state, { type: "start-match", firstPlayerId });

const report = (state: Lifecycle, winningColor: ArmyColor, attemptNumber = 1) =>
  reduceLifecycle(state, {
    type: "report-result",
    roundNumber: currentRound(state)!.number,
    attemptNumber,
    winningColor,
  });

describe("M2 round lifecycle", () => {
  it("allocates once per colored army when opening a playable round", () => {
    const setup = genesis();
    expect(setup.rounds).toEqual([]);
    expect(() => start(setup, "unknown")).toThrow();
    const opened = start(setup, "bob");
    expect(currentRound(opened)).toMatchObject({
      phase: "preparation",
      priority: ["bob", "alice"],
      allocations: [
        { roundNumber: 1, armyId: "red-army", points: 2_500 },
        { roundNumber: 1, armyId: "blue-army", points: 2_500 },
      ],
    });
    expect(() => start(opened)).toThrow("already started");
    expect(setup.rounds).toEqual([]);
  });

  it("requires the correct turn and physical operator and never reopens locked placement", () => {
    const prepared = delegatePlacement(start());
    expect(delegatePlacement(prepared)).toBe(prepared);
    expect(placementFor(prepared, "red-army").ordinaryPlacement).toBe("locked");
    const first = reduceLifecycle(prepared, {
      type: "finish-preparation",
      roundNumber: 1,
    });
    expect(placementFor(first, "red-army")).toEqual({
      ownerPlayerId: "alice",
      operatorPlayerId: "bob",
      ordinaryPlacement: "open",
      existingUnits: "locked",
    });
    const confirmBlue = {
      type: "confirm-placement",
      roundNumber: 1,
      armyId: "blue-army",
      operatorPlayerId: "alice",
    } as const;
    const confirmRed = {
      ...confirmBlue,
      armyId: "red-army",
      operatorPlayerId: "bob",
    } as const;
    expect(() => reduceLifecycle(first, confirmBlue)).toThrow();
    expect(() =>
      reduceLifecycle(first, { ...confirmRed, operatorPlayerId: "alice" }),
    ).toThrow();
    const intermission = reduceLifecycle(first, confirmRed);
    expect(placementFor(intermission, "red-army").ordinaryPlacement).toBe(
      "locked",
    );
    expect(() => reduceLifecycle(intermission, confirmBlue)).toThrow();
    const second = reduceLifecycle(intermission, {
      type: "finish-intermission",
      roundNumber: 1,
    });
    expect(() => exchangeArmies(second)).toThrow();
    expect(() => reduceLifecycle(second, confirmRed)).toThrow();
    const readiness = reduceLifecycle(second, confirmBlue);
    expect(currentRound(readiness)?.phase).toBe("readiness");
    expect(() => report(readiness, "red")).toThrow();
  });

  it("uses battle-time ownership for the result and carries priority by player", () => {
    const started = start();
    const switched = exchangeArmies(started);
    expect(exchangeArmies(switched).ownership).toEqual(started.ownership);
    const battle = ready(switched);
    const result = report(battle, "blue");
    expect(currentRound(result)?.result).toEqual({
      attemptNumber: 1,
      winningColor: "blue",
      winnerId: "alice",
      loserId: "bob",
    });
    expect(scoreFor(result, "bob")).toEqual({
      wins: 0,
      losses: 1,
      lossStreak: 1,
      letters: "H",
    });
    expect(() => report(result, "red")).toThrow();
    const next = reduceLifecycle(result, {
      type: "start-next-round",
      roundNumber: 1,
    });
    const restored = exchangeArmies(next);
    expect(currentRound(restored)?.priority).toEqual(["alice", "bob"]);
    expect(currentRound(restored)?.delegated).toBe(false);
    expect(restored.rounds[0].attempts[0].ownership).toEqual(
      switched.ownership,
    );
    expect(currentRound(restored)?.allocations).toEqual([
      { roundNumber: 2, armyId: "red-army", points: 2_500 },
      { roundNumber: 2, armyId: "blue-army", points: 2_500 },
    ]);
  });

  it("restarts in place with contiguous attempts and rejects stale round and attempt reports", () => {
    const battle = ready(start());
    const restarted = reduceLifecycle(battle, {
      type: "restart-battle",
      roundNumber: 1,
      attemptNumber: 1,
    });
    expect(
      currentRound(restarted)?.attempts.map(({ number, status }) => [
        number,
        status,
      ]),
    ).toEqual([
      [1, "restarted"],
      [2, "in-progress"],
    ]);
    expect(currentRound(restarted)?.allocations).toBe(
      currentRound(battle)?.allocations,
    );
    expect(scoreFor(restarted, "bob").losses).toBe(0);
    expect(() => report(restarted, "red")).toThrow("current battle attempt");
    const decided = report(restarted, "red", 2);
    const following = ready(
      reduceLifecycle(decided, { type: "start-next-round", roundNumber: 1 }),
    );
    expect(() =>
      reduceLifecycle(following, {
        type: "report-result",
        roundNumber: 1,
        attemptNumber: 1,
        winningColor: "red",
      }),
    ).toThrow("current round");
    expect(scoreFor(decided, "bob").losses).toBe(1);
  });

  it.each([
    ["red", "red", "red", "red", "red"],
    ["red", "blue", "red", "blue", "red", "blue", "red", "blue", "red"],
  ] as const)("ends immediately on the fifth loss (%s)", (...colors) => {
    let match = start();
    colors.forEach((color, index) => {
      match = report(ready(match), color);
      if (index < colors.length - 1) {
        expect(matchWinner(match)).toBeUndefined();
        match = reduceLifecycle(match, {
          type: "start-next-round",
          roundNumber: index + 1,
        });
      }
    });
    expect(matchWinner(match)).toBe("alice");
    expect(scoreFor(match, "bob").letters).toBe("HORSE");
    expect(match.rounds).toHaveLength(colors.length);
    expect(() =>
      reduceLifecycle(match, {
        type: "start-next-round",
        roundNumber: colors.length,
      }),
    ).toThrow("already complete");
  });

  it("rejects invalid input at the command schema boundary", () => {
    expect(
      lifecycleActionSchema.safeParse({
        type: "report-result",
        roundNumber: 1,
        attemptNumber: 0,
        winningColor: "red",
      }).success,
    ).toBe(false);
    expect(
      lifecycleActionSchema.safeParse({
        type: "report-result",
        roundNumber: 1,
        attemptNumber: 1,
        winningColor: "green",
      }).success,
    ).toBe(false);
  });
});
