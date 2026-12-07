import { expect, it } from "vitest";
import {
  createLifecycle,
  reduceLifecycle,
  type Lifecycle,
} from "../src/domain/lifecycle";
import { commitSelection } from "../src/domain/obligations";
import {
  addExtraUnitDraws,
  addWackyReferral,
  replaceWarriorsForReconstruction,
  roundDraws,
} from "../src/domain/round-draws";

const pool = (name: string) => `${name}:shared`;
const initial = () =>
  reduceLifecycle(
    createLifecycle({
      playerIds: ["alice", "bob"],
      ownership: [
        { armyId: "red", color: "red", playerId: "alice" },
        { armyId: "blue", color: "blue", playerId: "bob" },
      ],
    }),
    { type: "start-match", firstPlayerId: "alice" },
  );

function loseRound(state: Lifecycle, roundNumber: number) {
  state = reduceLifecycle(state, { type: "finish-preparation", roundNumber });
  state = reduceLifecycle(state, {
    type: "confirm-placement",
    roundNumber,
    armyId: "red",
    operatorPlayerId: "alice",
  });
  state = reduceLifecycle(state, { type: "finish-intermission", roundNumber });
  state = reduceLifecycle(state, {
    type: "confirm-placement",
    roundNumber,
    armyId: "blue",
    operatorPlayerId: "bob",
  });
  state = reduceLifecycle(state, { type: "confirm-readiness", roundNumber });
  return reduceLifecycle(state, {
    type: "report-result",
    roundNumber,
    attemptNumber: 1,
    winningColor: "red",
  });
}

it("orders non-overlapping comeback draws independently of ordinary loss awards", () => {
  let state = initial();
  expect(
    roundDraws(state, pool, new Set(), true).obligations.map(
      ({ rule }) => rule,
    ),
  ).toEqual(["ordinary-recruitment", "ordinary-recruitment"]);
  state = reduceLifecycle(loseRound(state, 1), {
    type: "start-next-round",
    roundNumber: 1,
  });
  state = reduceLifecycle(loseRound(state, 2), {
    type: "start-next-round",
    roundNumber: 2,
  });
  const draws = roundDraws(state, pool, new Set(), true);
  expect(draws.qualifyingLosses).toEqual([1, 2]);
  const comeback = commitSelection(draws.obligations[1], {
    candidateId: "comeback",
    entryId: "five-units",
  });
  const selected = draws.obligations.map((item) =>
    item.id === comeback.id ? comeback : item,
  );
  expect(
    addExtraUnitDraws(selected, comeback, pool).map(({ rule, drawCount }) => [
      rule,
      drawCount,
    ]),
  ).toEqual([
    ["ordinary-recruitment", 1],
    ["comeback", 1],
    ["five-random-units", 5],
    ["ordinary-recruitment", 1],
    ["ordinary-loss", 1],
  ]);
  const reset = replaceWarriorsForReconstruction(selected, comeback);
  expect(reset.map(({ status }) => status)).toEqual([
    "pending",
    "resolved",
    "superseded",
    "pending",
  ]);
  state = reduceLifecycle(loseRound(state, 3), {
    type: "start-next-round",
    roundNumber: 3,
  });
  expect(
    roundDraws(state, pool, new Set([1, 2]), true).qualifyingLosses,
  ).toBeUndefined();
  state = reduceLifecycle(loseRound(state, 4), {
    type: "start-next-round",
    roundNumber: 4,
  });
  expect(
    roundDraws(state, pool, new Set([1, 2]), true).qualifyingLosses,
  ).toEqual([3, 4]);
  expect(
    roundDraws(loseRound(state, 5), pool, new Set([1, 2, 3, 4]), true)
      .obligations,
  ).toEqual([]);
});

it("inserts one Wacky draw and one referral-excluded follow-up before the next player", () => {
  const { obligations } = roundDraws(initial(), pool, new Set(), true);
  const first = commitSelection(obligations[0], {
    candidateId: "referral",
    entryId: "wacky-referral",
  });
  const next = addWackyReferral([first, obligations[1]], first, pool);
  expect(next.map(({ poolId }) => poolId)).toEqual([
    "warriors:shared",
    "wacky:shared",
    "warriors:shared",
    "warriors:shared",
  ]);
  expect(next[2].excludedEntryIds).toEqual(["wacky-referral"]);
  expect(next[2].dependencies).toEqual([next[1].id]);
  expect(() => addWackyReferral(next, first, pool)).toThrow("already exists");
});
