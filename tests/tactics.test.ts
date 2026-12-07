import { expect, it } from "vitest";
import { assignAward, deployAward, generateAward } from "../src/domain/awards";
import {
  createLifecycle,
  exchangeArmies,
  reduceLifecycle,
} from "../src/domain/lifecycle";
import {
  reconstructOrdinaryAwards,
  resolveEnemyDeletion,
} from "../src/domain/tactics";

const ownership = [
  { armyId: "red", color: "red", playerId: "alice" },
  { armyId: "blue", color: "blue", playerId: "bob" },
] as const;

it("deletes after the opposing placement, uses current ownership, and removes only the targeted free exemption", () => {
  const start = reduceLifecycle(
    createLifecycle({ playerIds: ["alice", "bob"], ownership }),
    { type: "start-match", firstPlayerId: "alice" },
  );
  const unlocked = reduceLifecycle(exchangeArmies(start), {
    type: "finish-preparation",
    roundNumber: 1,
  });
  const assigned = unlocked.ownership;
  const award = (id: string, role: "ordinary" | "designated-leader") =>
    deployAward(
      assignAward(
        generateAward({
          id,
          role,
          source: { type: "fixed", id },
          beneficiary: { type: "army", id: "blue" },
          unit: { id: "unit", cost: 500 },
          catalogueVersion: "catalogue",
          quantity: 1,
        }),
        assigned,
      ),
    );
  const awards = [
    award("free", "ordinary"),
    award("king", "designated-leader"),
  ];
  const deletion = { id: "deleted", beneficiaryId: "bob", roundNumber: 1 };
  expect(() =>
    resolveEnemyDeletion(
      unlocked,
      awards,
      deletion,
      { type: "paid-unit" },
      false,
    ),
  ).toThrow("after the opposing placement");
  const intermission = reduceLifecycle(unlocked, {
    type: "confirm-placement",
    roundNumber: 1,
    armyId: "blue",
    operatorPlayerId: "alice",
  });
  expect(() =>
    resolveEnemyDeletion(
      intermission,
      awards,
      deletion,
      { type: "free-unit", awardId: "king" },
      true,
    ),
  ).toThrow("not a legal");
  const result = resolveEnemyDeletion(
    intermission,
    awards,
    deletion,
    { type: "free-unit", awardId: "free" },
    true,
  );
  expect(result).toMatchObject({
    targetArmyId: "blue",
    awards: [{ status: "removed" }, { status: "deployed" }],
  });
  expect(
    resolveEnemyDeletion(
      intermission,
      awards,
      deletion,
      { type: "paid-unit" },
      true,
    ).awards,
  ).toBe(awards);
});

it("reconstruction clears previous ordinary exemptions and keeps current and opposing awards", () => {
  const award = (id: string, armyId: string) =>
    deployAward(
      assignAward(
        generateAward({
          id,
          role: "ordinary",
          source: { type: "fixed", id },
          beneficiary: { type: "army", id: armyId },
          unit: { id: "unit", cost: 500 },
          catalogueVersion: "catalogue",
          quantity: 3,
        }),
        ownership,
      ),
    );
  const awards = [
    award("previous", "red"),
    award("current", "red"),
    award("opposing", "blue"),
  ];
  expect(
    reconstructOrdinaryAwards(awards, "red", new Set(["current"])).map(
      ({ status }) => status,
    ),
  ).toEqual(["removed", "deployed", "deployed"]);
});
