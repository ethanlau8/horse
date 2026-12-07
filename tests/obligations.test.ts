import { describe, expect, it } from "vitest";
import {
  blockObligation,
  canDraw,
  comebackPair,
  commitSelection,
  excludeCandidate,
  openObligation,
  retryObligation,
} from "../src/domain/obligations";

describe("draw obligations", () => {
  const spec = {
    id: "round:3:comeback:units",
    rule: "five-random-units",
    poolId: "units",
    recipients: [{ kind: "player", id: "red-player" }],
    drawCount: 2,
    relationship: { kind: "nested", parentId: "round:3:comeback" },
    dependencies: [],
    waiverAllowed: false,
  } as const;
  it("preserves committed draws on interruption and clears temporary exclusions only on resolution", () => {
    const first = { candidateId: "one", entryId: "unit-a" };
    const current = excludeCandidate(
      commitSelection(openObligation(spec), first),
      "unit-b",
    );
    const blocked = blockObligation(current);
    expect(canDraw(blocked, [], false)).toBe(false);
    expect(retryObligation(blocked)).toEqual(current);
    expect(() => commitSelection(current, first)).toThrow("already committed");
    expect(() =>
      commitSelection(current, { candidateId: "two", entryId: "unit-b" }),
    ).toThrow("excluded");
    const second = { candidateId: "two", entryId: "unit-c" };
    expect(commitSelection(current, second)).toMatchObject({
      committed: [first, second],
      excludedEntryIds: [],
      status: "resolved",
    });
  });
  it("gates on resolved prerequisites and stops future draws after match termination", () => {
    const dependent = openObligation({
      ...spec,
      id: "follow-up",
      dependencies: [spec.id],
    });
    const prerequisite = openObligation({ ...spec, drawCount: 1 });
    expect(canDraw(dependent, [prerequisite], false)).toBe(false);
    const resolved = commitSelection(prerequisite, {
      candidateId: "one",
      entryId: "unit-a",
    });
    expect(canDraw(dependent, [resolved], false)).toBe(true);
    expect(canDraw(dependent, [resolved], true)).toBe(false);
  });
});

it("uses non-overlapping loss pairs and breaks qualification on a win", () => {
  const loss = (roundNumber: number) => ({
    roundNumber,
    winnerId: "blue",
    loserId: "red",
  });
  const win = { roundNumber: 2, winnerId: "red", loserId: "blue" };
  expect(
    comebackPair("red", [loss(1), win, loss(3)], new Set()),
  ).toBeUndefined();
  expect(comebackPair("red", [loss(1), loss(2)], new Set())).toEqual([1, 2]);
  expect(
    comebackPair("red", [loss(1), loss(2), loss(3)], new Set([1, 2])),
  ).toBeUndefined();
  expect(
    comebackPair("red", [loss(1), loss(2), loss(3), loss(4)], new Set([1, 2])),
  ).toEqual([3, 4]);
});
