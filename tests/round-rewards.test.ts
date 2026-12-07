import { describe, expect, it } from "vitest";
import { assignAward, deployAward, generateAward } from "../src/domain/awards";
import { deriveArmyEconomy } from "../src/domain/economy";
import {
  resolveRoundRewards,
  resolveTankChoice,
  type RecordedRewardUnit,
} from "../src/domain/round-rewards";

const assignments = [
  { playerId: "blue-player", armyId: "red" },
  { playerId: "red-player", armyId: "blue" },
] as const;
const prices: Record<string, number> = {
  "legacy:flag-bearer": 500,
  "legacy:banner-bearer": 500,
  "renaissance:da-vinci-tank": 4_000,
  "legacy:tank": 6_000,
  "ancient:hoplite": 180,
};
const resolveUnit = (id: string): RecordedRewardUnit | undefined =>
  prices[id] === undefined
    ? undefined
    : { id, cost: prices[id], catalogueVersion: "fixture-v1" };

function deployed(id: string, armyId: string) {
  return deployAward(
    assignAward(
      generateAward({
        id,
        source: { type: "fixed", id },
        role: "ordinary",
        quantity: 1,
        beneficiary: { type: "army", id: armyId },
        unit: { id: "old-unit", cost: 900 },
        catalogueVersion: "fixture-old",
      }),
      assignments,
    ),
  );
}

describe("resolve M4 round rewards", () => {
  it("clears the final army's old assets before current awards and applies personal benefits after a switch", () => {
    const retained = deployed("already-deployed-this-round", "blue");
    const other = deployed("other-army-stays", "red");
    const result = resolveRoundRewards({
      awards: [deployed("old", "blue"), retained, other],
      bonuses: [
        {
          id: "previous-bonus",
          armyId: "red",
          playerId: "red-player",
          points: 1_500,
        },
      ],
      assignments,
      resolveUnit,
      currentAwardIds: new Set([retained.id]),
      intents: [
        {
          type: "personal-unit",
          id: "ordinary-loss",
          playerId: "red-player",
          unitId: "ancient:hoplite",
        },
        { type: "reconstruction", id: "pick-two", playerId: "red-player" },
        {
          type: "personal-bonus",
          id: "current-bonus",
          playerId: "red-player",
          points: 2_000,
        },
      ],
    });
    expect(result.awards).toMatchObject([
      { id: "old", status: "removed", armyId: "blue" },
      { id: retained.id, status: "deployed", armyId: "blue" },
      { id: other.id, status: "deployed", armyId: "red" },
      {
        id: "ordinary-loss",
        status: "pending",
        armyId: "blue",
        unitCost: 180,
        catalogueVersion: "fixture-v1",
      },
    ]);
    expect(
      result.bonuses.map(({ armyId, points }) => [armyId, points]),
    ).toEqual([
      ["red", 1_500],
      ["blue", 2_000],
    ]);
    expect(result.rebuilds).toEqual([
      { id: "pick-two", playerId: "red-player", armyId: "blue" },
    ]);
  });

  it("gives each army exactly three Legacy Flag Bearers, never Banner Bearers", () => {
    const result = resolveRoundRewards({
      awards: [],
      bonuses: [],
      assignments,
      resolveUnit,
      intents: [{ type: "flag-bearers", id: "wacky:flags" }],
    });
    expect(result.awards).toMatchObject([
      {
        unitId: "legacy:flag-bearer",
        quantity: 3,
        armyId: "red",
        status: "pending",
      },
      {
        unitId: "legacy:flag-bearer",
        quantity: 3,
        armyId: "blue",
        status: "pending",
      },
    ]);
    for (const { armyId } of assignments) {
      expect(
        deriveArmyEconomy({
          armyId,
          allocations: [],
          awards: result.awards,
          bonuses: [],
        }),
      ).toMatchObject({ paidAllowance: 0, pendingFreeValue: 1_500 });
    }
    expect(() =>
      resolveRoundRewards({
        awards: [],
        bonuses: [],
        assignments,
        intents: [{ type: "flag-bearers", id: "wacky:flags" }],
        resolveUnit: () => resolveUnit("legacy:banner-bearer"),
      }),
    ).toThrow("legacy:flag-bearer");
  });

  it("lets both army owners choose different compositions with frozen prices and idempotent confirmation", () => {
    const pending = resolveRoundRewards({
      awards: [],
      bonuses: [],
      assignments,
      resolveUnit,
      intents: [{ type: "tank-composition", id: "wacky:tanks" }],
    });
    const [red, blue] = pending.tankChoices;
    const redSelection = {
      choiceId: red.id,
      playerId: "blue-player",
      unitId: "renaissance:da-vinci-tank",
    };
    expect(() =>
      resolveTankChoice(pending, { ...redSelection, playerId: "red-player" }),
    ).toThrow("owner");
    const one = resolveTankChoice(pending, redSelection);
    expect(resolveTankChoice(one, redSelection)).toBe(one);
    expect(() =>
      resolveTankChoice(one, { ...redSelection, unitId: "legacy:tank" }),
    ).toThrow("already been resolved");
    const both = resolveTankChoice(one, {
      choiceId: blue.id,
      playerId: "red-player",
      unitId: "legacy:tank",
    });
    expect(both.awards).toMatchObject([
      {
        armyId: "red",
        unitId: "renaissance:da-vinci-tank",
        unitCost: 4_000,
        quantity: 3,
      },
      { armyId: "blue", unitId: "legacy:tank", unitCost: 6_000, quantity: 2 },
    ]);
    expect(both.tankChoices.map(({ status }) => status)).toEqual([
      "resolved",
      "resolved",
    ]);
  });
});
