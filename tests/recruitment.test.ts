import { describe, expect, it } from "vitest";
import {
  composeRecruitment,
  isRecruitmentEligible,
} from "../src/domain/recruitment";

const atThreshold = { cost: 250, melee: true, ranged: true };

describe("M2 recruitment permissions", () => {
  it("V16: adds Secret without bypassing the threshold or unlocking Legacy", () => {
    const permission = composeRecruitment(
      { type: "filtered-standard", predicate: "at-most-250" },
      ["Secret"],
    );
    expect(
      isRecruitmentEligible({ ...atThreshold, faction: "Secret" }, permission),
    ).toBe(true);
    expect(
      isRecruitmentEligible(
        { ...atThreshold, faction: "Secret", cost: 251 },
        permission,
      ),
    ).toBe(false);
    expect(
      isRecruitmentEligible(
        { ...atThreshold, faction: "Legacy", cost: 1 },
        permission,
      ),
    ).toBe(false);

    const standardOnly = composeRecruitment({
      type: "filtered-standard",
      predicate: "at-least-250",
    });
    expect(
      isRecruitmentEligible(
        { ...atThreshold, faction: "Medieval" },
        standardOnly,
      ),
    ).toBe(true);
    expect(
      isRecruitmentEligible(
        { ...atThreshold, faction: "Medieval", cost: 249 },
        standardOnly,
      ),
    ).toBe(false);
    expect(
      isRecruitmentEligible(
        { ...atThreshold, faction: "Secret" },
        standardOnly,
      ),
    ).toBe(false);
  });

  it("uses independent melee and ranged flags without inferring support exceptions", () => {
    const hybrid = { ...atThreshold, faction: "Medieval" } as const;
    const melee = composeRecruitment({
      type: "filtered-standard",
      predicate: "melee",
    });
    const ranged = composeRecruitment({
      type: "filtered-standard",
      predicate: "ranged",
    });
    expect(isRecruitmentEligible(hybrid, melee)).toBe(true);
    expect(isRecruitmentEligible(hybrid, ranged)).toBe(true);
    expect(isRecruitmentEligible({ ...hybrid, melee: false }, melee)).toBe(
      false,
    );
    expect(isRecruitmentEligible({ ...hybrid, ranged: false }, ranged)).toBe(
      false,
    );
  });

  it("accepts direct Legacy but restricts choose-one and Pick Two to distinct standard factions", () => {
    const direct = composeRecruitment({ type: "faction", faction: "Legacy" });
    expect(
      isRecruitmentEligible({ ...atThreshold, faction: "Legacy" }, direct),
    ).toBe(true);
    expect(() =>
      composeRecruitment({ type: "choice", count: 1, factions: ["Legacy"] }),
    ).toThrow();
    expect(() =>
      composeRecruitment({
        type: "choice",
        count: 2,
        factions: ["Tribal", "Tribal"],
      }),
    ).toThrow();
    expect(() =>
      composeRecruitment({
        type: "choice",
        count: 2,
        factions: ["Tribal", "Special Faction"],
      }),
    ).toThrow();
    const permission = composeRecruitment(
      { type: "choice", count: 2, factions: ["Tribal", "Farmer"] },
      ["Secret"],
    );
    expect(permission.baseFactions).toEqual(["Tribal", "Farmer"]);
    expect(permission.additiveFactions).toEqual(["Secret"]);
  });
});
