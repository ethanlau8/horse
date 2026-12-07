import { describe, expect, it } from "vitest";
import {
  applySelection,
  drawCandidate,
  prepareDistribution,
  restoreWheelEntry,
  uniformInteger,
  wheelPoolSchema,
  type WheelEntry,
  type WheelPool,
} from "../src/domain/selection";
import {
  buildWheelPool,
  standardWheelDefinitions,
  wheelContextualExclusions,
} from "../src/domain/selection-definitions";

function entry(id: string, overrides: Partial<WheelEntry> = {}): WheelEntry {
  return {
    id,
    label: id,
    baseWeight: 100,
    currentWeight: 100,
    enabled: true,
    removed: false,
    removalPolicy: "consume",
    ...overrides,
  };
}

function pool(...entries: WheelEntry[]): WheelPool {
  return wheelPoolSchema.parse({ id: "warriors:shared", entries });
}

function ready(...args: Parameters<typeof prepareDistribution>) {
  const prepared = prepareDistribution(...args);
  if (prepared.status === "blocked") throw new Error(prepared.reason);
  return prepared;
}

describe("weighted wheel selection", () => {
  it("uses a single half-open range and cent weights for the frozen distribution", () => {
    const distribution = ready(
      pool(entry("a", { currentWeight: 2 }), entry("b", { currentWeight: 3 })),
    ).distribution;
    const indices = [0, 1, 2, 3, 4];
    expect(
      indices.map((index) =>
        drawCandidate(distribution, (bound) => {
          expect(bound).toBe(5);
          return index;
        }),
      ),
    ).toEqual(["a", "a", "b", "b", "b"]);
    for (const invalid of [-1, 0.5, 5, Infinity, NaN]) {
      expect(() => drawCandidate(distribution, () => invalid)).toThrow(
        RangeError,
      );
    }
  });

  it("rejects invalid weights, duplicate entry IDs, and unsafe totals", () => {
    expect(() => pool(entry("a", { currentWeight: -1 }))).toThrow();
    expect(() => pool(entry("a", { baseWeight: 1.5 }))).toThrow();
    expect(() => pool(entry("a"), entry("a"))).toThrow();
    expect(
      prepareDistribution(
        pool(
          entry("a", { currentWeight: Number.MAX_SAFE_INTEGER }),
          entry("b"),
        ),
      ),
    ).toEqual({ status: "blocked", reason: "weight-overflow" });
  });

  it("drops the biased tail for both 32- and 53-bit bounds", () => {
    const samples32 = [2 ** 32 - 1, 7];
    expect(uniformInteger(() => samples32.shift()!)(3)).toBe(1);
    expect(samples32).toHaveLength(0);
    const samples53 = [2 ** 32 - 1, 2 ** 32 - 1, 2 ** 32 - 1, 2 ** 32 - 2];
    expect(
      uniformInteger(() => samples53.shift()!)(Number.MAX_SAFE_INTEGER),
    ).toBe(Number.MAX_SAFE_INTEGER - 1);
    expect(samples53).toHaveLength(0);
  });

  it("filters contextual eligibility, temporary exclusions, disabled entries and zero weight independently", () => {
    const source = pool(
      entry("available"),
      entry("disabled", { enabled: false }),
      entry("wrong-context"),
      entry("excluded"),
      entry("zero", { currentWeight: 0 }),
      entry("consumed", { removed: true }),
    );
    const prepared = ready(source, {
      eligibleEntryIds: [
        "available",
        "disabled",
        "excluded",
        "zero",
        "consumed",
      ],
      excludedEntryIds: ["excluded"],
    });
    expect(prepared.distribution.entries).toEqual([
      { entryId: "available", weight: 100 },
    ]);
    expect(prepared.restoredEntryIds).toEqual([]);
    expect(
      ready(source).distribution.entries.some(
        ({ entryId }) => entryId === "excluded",
      ),
    ).toBe(true);
  });

  it("restores consumed recruitment when the retained referral is excluded (V17–V19)", () => {
    const source = pool(
      entry("wacky-referral", { removalPolicy: "retain" }),
      entry("ancient", { currentWeight: 240, removed: true }),
      entry("tribal", { currentWeight: 0, removed: true }),
      entry("excluded", { removed: true }),
      entry("disabled", { enabled: false, removed: true }),
      entry("ineligible", { removed: true }),
    );
    const context = {
      eligibleEntryIds: [
        "wacky-referral",
        "ancient",
        "tribal",
        "excluded",
        "disabled",
      ],
      excludedEntryIds: ["wacky-referral", "excluded"],
    };
    const prepared = ready(source, context);
    expect(prepared.distribution.entries).toEqual([
      { entryId: "ancient", weight: 100 },
      { entryId: "tribal", weight: 100 },
    ]);
    expect(prepared.restoredEntryIds).toEqual(["ancient", "tribal"]);
    expect(source.entries.find(({ id }) => id === "tribal")?.removed).toBe(
      true,
    );
    const result = applySelection(source, prepared, "ancient");
    expect(
      result.entries.filter(({ removed }) => removed).map(({ id }) => id),
    ).toEqual(["ancient", "excluded", "disabled", "ineligible"]);
    expect(
      result.entries.find(({ id }) => id === "tribal")?.currentWeight,
    ).toBe(100);
    expect(
      ready(source, { ...context, restorationWeight: "accumulated" })
        .distribution.entries,
    ).toEqual([{ entryId: "ancient", weight: 240 }]);
  });

  it("blocks when restoration is disabled or all available and restorable weights are zero (V20)", () => {
    const source = pool(
      entry("available", { currentWeight: 0 }),
      entry("removed", { removed: true, baseWeight: 0, currentWeight: 0 }),
    );
    expect(prepareDistribution(source)).toEqual({
      status: "blocked",
      reason: "no-positive-weight",
    });
    expect(
      prepareDistribution(source, {
        excludedEntryIds: ["available", "removed"],
      }),
    ).toEqual({ status: "blocked", reason: "no-eligible-entries" });
    expect(
      prepareDistribution(pool(entry("removed", { removed: true })), {
        restoreOnExhaustion: false,
      }),
    ).toEqual({ status: "blocked", reason: "no-positive-weight" });
  });

  it("applies removal once to a selected slice and does not consume retained slices", () => {
    const source = pool(
      entry("retained", { removalPolicy: "retain" }),
      entry("removed"),
    );
    const prepared = ready(source);
    expect(applySelection(source, prepared, "retained")).toEqual(source);
    const consumed = applySelection(source, prepared, "removed");
    expect(consumed.entries[1].removed).toBe(true);
    expect(() => applySelection(consumed, prepared, "removed")).toThrow();
    expect(() => applySelection(source, prepared, "unknown")).toThrow();
    expect(() =>
      applySelection({ ...source, id: "separate" }, prepared, "removed"),
    ).toThrow();
  });

  it("restores disabled membership without enabling the entry", () => {
    const source = pool(
      entry("disabled", { enabled: false, removed: true, currentWeight: 240 }),
    );
    expect(restoreWheelEntry(source, "disabled").entries[0]).toMatchObject({
      enabled: false,
      removed: false,
      currentWeight: 100,
    });
    expect(
      restoreWheelEntry(source, "disabled", "accumulated").entries[0],
    ).toMatchObject({ enabled: false, removed: false, currentWeight: 240 });
  });
});

describe("standard wheel definitions", () => {
  it("includes every designed outcome without exposing later or undefined mechanics in M3", () => {
    expect(
      Object.fromEntries(
        Object.entries(standardWheelDefinitions).map(([wheel, entries]) => [
          wheel,
          entries.length,
        ]),
      ),
    ).toEqual({ warriors: 21, units: 139, losers: 7, wacky: 13, leaders: 17 });
    const warriors = buildWheelPool("warriors", { milestone: 3 });
    expect(warriors.entries.filter(({ enabled }) => enabled)).toHaveLength(20);
    expect(
      warriors.entries.find(({ id }) => id === "wacky-referral"),
    ).toMatchObject({ enabled: false, removalPolicy: "retain" });
    expect(
      buildWheelPool("losers", { milestone: 5 }).entries.find(
        ({ id }) => id === "reset-special",
      )?.enabled,
    ).toBe(false);
    expect(
      buildWheelPool("wacky", { milestone: 5 }).entries.find(
        ({ id }) => id === "all-fly",
      )?.enabled,
    ).toBe(false);
    expect(
      buildWheelPool("wacky", {
        milestone: 5,
        supportsBugDlc: true,
      }).entries.find(({ id }) => id === "all-fly")?.enabled,
    ).toBe(true);
  });

  it("keeps player pools and match-wide Units and Leaders separate (V21)", () => {
    const source = buildWheelPool("units", { milestone: 5 });
    const personal = buildWheelPool("units", { milestone: 5, playerId: "p1" });
    const leaders = buildWheelPool("leaders", { milestone: 5 });
    const unitId = "secret:artemis";
    const result = applySelection(source, ready(source), unitId);
    expect(new Set([source.id, personal.id, leaders.id]).size).toBe(3);
    expect(result.entries.find(({ id }) => id === unitId)?.removed).toBe(true);
    expect(personal.entries.find(({ id }) => id === unitId)?.removed).toBe(
      false,
    );
    expect(leaders.entries.find(({ id }) => id === unitId)?.removed).toBe(
      false,
    );
  });

  it("uses the wheel operation to drive contextual exclusions and the correct fixed Flag Bearer award", () => {
    expect(
      wheelContextualExclusions(standardWheelDefinitions.warriors, {
        warriorsFollowUp: true,
      }),
    ).toEqual(["wacky-referral"]);
    expect(
      wheelContextualExclusions(standardWheelDefinitions.wacky, {
        kingModeActiveOrScheduled: true,
        secretPermissionActiveOrScheduled: true,
      }),
    ).toEqual(["dupe-kings", "secret-always"]);
    expect(
      standardWheelDefinitions.wacky.find(({ id }) => id === "flag-bearers")
        ?.operation,
    ).toEqual({ type: "award-units", unitId: "legacy:flag-bearer", count: 3 });
  });
});
