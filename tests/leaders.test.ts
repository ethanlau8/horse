import { describe, expect, it } from "vitest";
import {
  assignAward,
  deployAward,
  generateAward,
  type Award,
} from "../src/domain/awards";
import { deriveArmyEconomy } from "../src/domain/economy";
import { referenceCatalogue } from "../src/domain/catalogue";
import {
  activateSetupKingMode,
  applySharedLeaderSelection,
  beginDupe,
  canSelectDupe,
  captureSharedLeaderSelection,
  completeDupeSharedDraw,
  deleteFreeAwardUnit,
  kingTargets,
  pairedLeadersReady,
  reconstructAwardAssets,
  startingLeaderRequirement,
  type KingMode,
  type SharedLeaderSelection,
} from "../src/domain/leaders";

const assignments = [
  { playerId: "alice", armyId: "red" },
  { playerId: "bob", armyId: "blue" },
];
const switched = [
  { playerId: "alice", armyId: "blue" },
  { playerId: "bob", armyId: "red" },
];
const inactive: KingMode = { status: "inactive" };

const mammoth = {
  unitId: "tribal:mammoth",
  unitCost: 2200,
  catalogueVersion: "0.3-working",
};
const reaper = {
  unitId: "spooky:reaper",
  unitCost: 2500,
  catalogueVersion: "0.3-working",
};

function selection(
  id: string,
  method: "units" | "leaders",
  unit = mammoth,
): SharedLeaderSelection {
  return { id, method, poolScope: "match", ...unit };
}

function deployAll(awards: readonly Award[]): Award[] {
  return awards.map((award) =>
    award.status === "pending" ? deployAward(award) : award,
  );
}

function ordinary(id: string, armyId: string, unit = mammoth): Award {
  const award = generateAward({
    id,
    beneficiary: { type: "army", id: armyId },
    source: { type: "selection", id: `${id}:source` },
    quantity: 1,
    unit: { id: unit.unitId, cost: unit.unitCost },
    catalogueVersion: unit.catalogueVersion,
    role: "ordinary",
  });
  return assignAward(award, assignments);
}

describe("M5 designated leader primitives", () => {
  it("captures a versioned reference for an eligible shared unit or manual choice", () => {
    const leaders = {
      id: "leaders-draw",
      method: "leaders",
      poolScope: "match",
    } as const;
    expect(() =>
      captureSharedLeaderSelection(
        leaders,
        "tribal:clubber",
        referenceCatalogue,
      ),
    ).toThrow(/unavailable/i);
    expect(() =>
      captureSharedLeaderSelection(
        leaders,
        mammoth.unitId,
        referenceCatalogue,
        [mammoth.unitId],
      ),
    ).toThrow(/unavailable/i);
    expect(
      captureSharedLeaderSelection(leaders, mammoth.unitId, referenceCatalogue),
    ).toEqual({ ...leaders, ...mammoth });
    expect(
      captureSharedLeaderSelection(
        { id: "manual", method: "manual" },
        "tribal:clubber",
        referenceCatalogue,
      ),
    ).toMatchObject({
      method: "manual",
      unitCost: 70,
      catalogueVersion: "0.3-working",
    });
  });
  it("V02: shares one setup selection across a duel and King Mode, and requires two deployed targets", () => {
    expect(
      startingLeaderRequirement({
        startingLeaders: false,
        openingInitiative: "manual",
        victory: "defeat-army",
      }),
    ).toBeUndefined();
    expect(
      startingLeaderRequirement({
        startingLeaders: true,
        openingInitiative: "king-duel",
        victory: "protect-king",
      }),
    ).toEqual({
      count: 1,
      method: "units",
      purposes: ["starting-leaders", "opening-duel", "king-mode"],
    });
    expect(
      startingLeaderRequirement({
        startingLeaders: true,
        openingInitiative: "dice",
        victory: "defeat-army",
        selectionMethod: "manual",
      })?.method,
    ).toBe("manual");

    const pair = applySharedLeaderSelection(
      [],
      assignments,
      selection("opening", "units"),
      "setup",
    );
    expect(pair.awards.map(({ source }) => source)).toEqual([
      { type: "selection", id: "opening" },
      { type: "selection", id: "opening" },
    ]);
    expect(pair.awards.map(({ id }) => id)).toEqual(pair.deployAwardIds);
    expect(pairedLeadersReady(pair.awards, assignments)).toBe(false);
    expect(
      activateSetupKingMode(pair.awards, assignments, "setup-king"),
    ).toEqual({ status: "active", sourceId: "setup-king" });
    expect(pairedLeadersReady(deployAll(pair.awards), assignments)).toBe(true);
    expect(() => activateSetupKingMode([], assignments, "setup-king")).toThrow(
      /matching/i,
    );
  });

  it("V22/V23: protects only the designated deployed unit while King Mode is active", () => {
    const pair = applySharedLeaderSelection(
      [ordinary("ordinary-red", "red")],
      assignments,
      selection("first", "leaders"),
      "randomise",
    );
    const deployed = deployAll(pair.awards);
    const id = "first:leader:red";
    const active = activateSetupKingMode(deployed, assignments, "setup");
    expect(() =>
      deleteFreeAwardUnit(deployed, { awardId: id, armyId: "red" }, active),
    ).toThrow(/protects/i);
    const deletedOrdinary = deleteFreeAwardUnit(
      deployed,
      { awardId: "ordinary-red", armyId: "red" },
      active,
    );
    expect(pairedLeadersReady(deletedOrdinary, assignments)).toBe(true);
    const deletedLeader = deleteFreeAwardUnit(
      deployed,
      { awardId: id, armyId: "red" },
      inactive,
    );
    expect(
      deletedLeader.find(({ id: awardId }) => awardId === id)?.status,
    ).toBe("removed");
    expect(
      deletedLeader.find(({ id: awardId }) => awardId === "ordinary-red")
        ?.status,
    ).toBe("deployed");
    expect(pairedLeadersReady(deletedLeader, assignments)).toBe(false);
    expect(
      kingTargets(deployed, switched)?.map(({ armyId, id: awardId }) => [
        armyId,
        awardId,
      ]),
    ).toEqual([
      ["blue", "first:leader:blue"],
      ["red", "first:leader:red"],
    ]);
  });

  it("V24/V25 and AUD-B02: adds only the missing Dupe counterpart and preserves the surviving exemption through reset", () => {
    const starting = applySharedLeaderSelection(
      [ordinary("old-red", "red")],
      assignments,
      selection("start", "units"),
      "setup",
    );
    const oneRemaining = deleteFreeAwardUnit(
      deployAll(starting.awards),
      { awardId: "start:leader:blue", armyId: "blue" },
      inactive,
    );
    const dupe = beginDupe(
      inactive,
      [...oneRemaining, ordinary("current-red", "red", reaper)],
      assignments,
      "dupe",
    );
    expect(dupe.mode.status).toBe("active");
    expect(dupe.deployAwardIds).toEqual(["dupe:leader:blue"]);
    expect(dupe.needsSharedUnitsDraw).toBe(false);

    const rebuilt = reconstructAwardAssets(dupe.awards, {
      armyId: "red",
      mode: dupe.mode,
      currentAwardIds: ["current-red"],
    });
    expect(rebuilt.retainOrRedeployLeaderId).toBe("start:leader:red");
    expect(rebuilt.awards.find(({ id }) => id === "old-red")?.status).toBe(
      "removed",
    );
    expect(
      kingTargets(rebuilt.awards, assignments)?.map(({ id }) => id),
    ).toEqual(["start:leader:red", "dupe:leader:blue"]);
    expect(
      deriveArmyEconomy({
        armyId: "red",
        allocations: [],
        bonuses: [],
        awards: rebuilt.awards,
      }),
    ).toMatchObject({
      deployedFreeValue: 2200,
      pendingFreeValue: 2500,
    });
    expect(
      deriveArmyEconomy({
        armyId: "blue",
        allocations: [],
        bonuses: [],
        awards: rebuilt.awards,
      }),
    ).toMatchObject({
      deployedFreeValue: 0,
      pendingFreeValue: 2200,
    });
    expect(pairedLeadersReady(deployAll(rebuilt.awards), assignments)).toBe(
      true,
    );
  });

  it("requires one shared Units selection for Dupe when neither leader exists and excludes committed activation", () => {
    const scheduled = beginDupe(inactive, [], assignments, "dupe");
    expect(scheduled.needsSharedUnitsDraw).toBe(true);
    expect(canSelectDupe(scheduled.mode)).toBe(false);
    expect(() =>
      beginDupe(scheduled.mode, [], assignments, "second-dupe"),
    ).toThrow(/scheduled/i);
    expect(() =>
      completeDupeSharedDraw(
        scheduled.mode,
        [],
        assignments,
        "dupe",
        selection("wrong", "leaders"),
      ),
    ).toThrow(/Units/i);

    const active = completeDupeSharedDraw(
      scheduled.mode,
      [],
      assignments,
      "dupe",
      selection("units-draw", "units"),
    );
    expect(active.deployAwardIds).toEqual([
      "units-draw:leader:red",
      "units-draw:leader:blue",
    ]);
    expect(canSelectDupe(active.mode)).toBe(false);
    expect(() =>
      completeDupeSharedDraw(
        active.mode,
        active.awards,
        assignments,
        "dupe",
        selection("second-draw", "units"),
      ),
    ).toThrow(/pending/i);
  });

  it("V26: replaces both previous designations without accumulating free reinforcements", () => {
    const pair = applySharedLeaderSelection(
      [ordinary("ordinary-red", "red")],
      assignments,
      selection("opening", "units"),
      "setup",
    );
    const replacement = applySharedLeaderSelection(
      deployAll(pair.awards),
      assignments,
      selection("randomised", "leaders", reaper),
      "randomise",
    );
    expect(replacement.removeAwardIds).toEqual([
      "opening:leader:red",
      "opening:leader:blue",
    ]);
    expect(replacement.deployAwardIds).toEqual([
      "randomised:leader:red",
      "randomised:leader:blue",
    ]);
    const final = applySharedLeaderSelection(
      replacement.awards,
      assignments,
      selection("randomised-again", "leaders"),
      "randomise",
    );
    expect(final.removeAwardIds).toEqual([]);
    expect(
      final.awards
        .filter(({ status }) => status === "pending")
        .map(({ id }) => id),
    ).toEqual(final.deployAwardIds);
    expect(
      final.awards
        .filter(({ status }) => status === "waived")
        .map(({ id }) => id),
    ).toEqual(replacement.deployAwardIds);
    expect(final.awards.find(({ id }) => id === "ordinary-red")?.status).toBe(
      "deployed",
    );
  });

  it("retains a same-type final designation once through reset outside King Mode", () => {
    const pair = applySharedLeaderSelection(
      [],
      assignments,
      selection("opening", "units"),
      "setup",
    );
    const same = applySharedLeaderSelection(
      deployAll(pair.awards),
      assignments,
      selection("same", "leaders", { ...mammoth, unitCost: 2400 }),
      "randomise",
    );
    expect(same.deployAwardIds).toEqual([]);
    expect(same.removeAwardIds).toEqual([]);
    const reset = reconstructAwardAssets(same.awards, {
      armyId: "red",
      mode: inactive,
      currentAwardIds: [],
      finalSelectedLeaderUnitId: mammoth.unitId,
    });
    expect(reset.retainOrRedeployLeaderId).toBe("opening:leader:red");
    expect(
      reset.awards.filter(({ status }) => status === "deployed"),
    ).toHaveLength(2);
    expect(
      deriveArmyEconomy({
        armyId: "red",
        allocations: [],
        bonuses: [],
        awards: reset.awards,
      }).deployedFreeValue,
    ).toBe(2200);
    const noReselection = reconstructAwardAssets(same.awards, {
      armyId: "red",
      mode: inactive,
      currentAwardIds: [],
    });
    expect(noReselection.retainOrRedeployLeaderId).toBeUndefined();
    expect(kingTargets(noReselection.awards, assignments)).toBeUndefined();
  });
});
