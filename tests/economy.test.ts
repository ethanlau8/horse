import { describe, expect, it } from "vitest";
import {
  assignAward,
  deployAward,
  generateAward,
  removeAwardUnits,
  waiveAward,
} from "../src/domain/awards";
import { allocateRound, deriveArmyEconomy } from "../src/domain/economy";

const assignments = [
  { playerId: "alice", armyId: "red" },
  { playerId: "bob", armyId: "blue" },
] as const;

const roundOne = allocateRound([], 1, ["red", "blue"]);
const roundTwo = allocateRound(roundOne, 2, ["red", "blue"]);
const iceGiant = { id: "secret:ice-giant", cost: 6_000 };
const source = { type: "selection", id: "round-2:ordinary-loss" } as const;

function ordinaryAward(id: string, unit = iceGiant, quantity = 1) {
  return generateAward({
    id,
    source,
    beneficiary: { type: "player", id: "bob" },
    unit,
    quantity,
    catalogueVersion: "0.3-working",
    role: "ordinary",
  });
}

describe("M2 economy and awards", () => {
  it("allocates the standard opening amounts once and preserves recorded allocation changes", () => {
    expect(roundOne).toEqual([
      { armyId: "red", roundNumber: 1, points: 2500 },
      { armyId: "blue", roundNumber: 1, points: 2500 },
    ]);
    expect(allocateRound(roundOne, 1, ["blue", "red"])).toBe(roundOne);
    expect(() => allocateRound(roundOne, 1, ["red", "blue"], 3000)).toThrow();
    const changed = allocateRound(roundOne, 2, ["red", "blue"], 3000);
    expect(
      deriveArmyEconomy({
        armyId: "red",
        allocations: changed,
        bonuses: [],
        awards: [],
      }).base,
    ).toBe(5500);
  });

  it("V03/V10: carries ordinary capacity and counts an Ice Giant exactly once", () => {
    const pending = assignAward(ordinaryAward("award-1"), assignments);
    const input = { armyId: "blue", allocations: roundTwo, bonuses: [] };
    expect(
      deriveArmyEconomy({ ...input, awards: [pending], actualValue: 2400 }),
    ).toMatchObject({
      paidAllowance: 5000,
      deployedFreeValue: 0,
      pendingFreeValue: 6000,
      currentCeiling: 5000,
      finalCeiling: 11000,
      actualPaid: 2400,
      remainingPaid: 2600,
    });

    const deployed = deployAward(pending);
    expect(
      deriveArmyEconomy({ ...input, awards: [deployed], actualValue: 8400 }),
    ).toMatchObject({
      paidAllowance: 5000,
      deployedFreeValue: 6000,
      pendingFreeValue: 0,
      currentCeiling: 11000,
      finalCeiling: 11000,
      actualPaid: 2400,
      remainingPaid: 2600,
    });
    expect(() => deployAward(deployed)).toThrow();
    expect(() =>
      deriveArmyEconomy({ ...input, awards: [pending, deployed] }),
    ).toThrow(/duplicate/i);
  });

  it("keeps applied assets with their army and assigns pending personal awards after ownership resolves", () => {
    const original = deployAward(
      assignAward(ordinaryAward("award-1"), assignments),
    );
    const swapped = [
      { playerId: "alice", armyId: "blue" },
      { playerId: "bob", armyId: "red" },
    ];
    const pending = assignAward(ordinaryAward("award-2"), swapped);
    const input = {
      allocations: roundTwo,
      awards: [original, pending],
      bonuses: [{ id: "bonus-2", armyId: "blue", points: 1500 }],
    };
    expect(deriveArmyEconomy({ ...input, armyId: "blue" })).toMatchObject({
      permanentBonus: 1500,
      deployedFreeValue: 6000,
      pendingFreeValue: 0,
    });
    expect(deriveArmyEconomy({ ...input, armyId: "red" })).toMatchObject({
      permanentBonus: 0,
      deployedFreeValue: 0,
      pendingFreeValue: 6000,
    });
  });

  it("reduces retained quantity and withdrawal without creating paid purchasing credit", () => {
    const pending = assignAward(
      ordinaryAward("award-1", { id: "legacy:flag-bearer", cost: 500 }, 3),
      assignments,
    );
    const deployed = deployAward(pending);
    const partial = removeAwardUnits(deployed, 1);
    expect(deployed).toMatchObject({ retainedQuantity: 3 });
    expect(partial).toMatchObject({
      unitId: "legacy:flag-bearer",
      retainedQuantity: 2,
      quantity: 3,
    });
    expect(() => removeAwardUnits(partial, 3)).toThrow();

    const input = { armyId: "blue", allocations: roundTwo, bonuses: [] };
    expect(
      deriveArmyEconomy({ ...input, awards: [partial], actualValue: 3400 }),
    ).toMatchObject({
      paidAllowance: 5000,
      deployedFreeValue: 1000,
      remainingPaid: 2600,
    });
    for (const award of [removeAwardUnits(partial, 2), waiveAward(pending)]) {
      expect(
        deriveArmyEconomy({ ...input, awards: [award], actualValue: 2400 }),
      ).toMatchObject({
        paidAllowance: 5000,
        pendingFreeValue: 0,
        deployedFreeValue: 0,
        remainingPaid: 2600,
      });
    }
  });

  it("uses award price at generation and keeps optional reporting separate", () => {
    const unit = { id: "secret:ice-giant", cost: 6000 };
    const award = ordinaryAward("award-1", unit);
    unit.cost = 6500;
    const input = {
      armyId: "blue",
      allocations: roundTwo,
      bonuses: [],
      awards: [deployAward(assignAward(award, assignments))],
    };
    expect(deriveArmyEconomy(input)).toMatchObject({
      deployedFreeValue: 6000,
      remainingPaid: undefined,
    });
    expect(
      deriveArmyEconomy({ ...input, actualValue: 5000 }).reportDiscrepancy,
    ).toBe("below-deployed-award-value");
    expect(
      deriveArmyEconomy({ ...input, actualValue: 11001 }).reportDiscrepancy,
    ).toBe("above-paid-allowance");
  });
});
