import { describe, expect, it } from "vitest";
import { deriveArmyEconomy } from "../src/domain/economy";
import {
  PHYSICS_MODIFIERS,
  activatePhysics,
  activePhysics,
  applyPermanentBonus,
  canSelectSecretAccess,
  hasSecretAccess,
  initialEffects,
  openEffectsRound,
  scheduleNextRoundEffect,
  scoreEffectsRound,
  selectSecretAccess,
  type MatchEffects,
  type PhysicsModifier,
} from "../src/domain/effects";

const originalOwners = [
  { playerId: "alice", armyId: "red" },
  { playerId: "bob", armyId: "blue" },
];
const switchedOwners = [
  { playerId: "alice", armyId: "blue" },
  { playerId: "bob", armyId: "red" },
];

function physics(
  state: MatchEffects,
  id: string,
  kind: PhysicsModifier,
  duration?: number,
) {
  return activatePhysics(state, {
    id,
    kind,
    supported: PHYSICS_MODIFIERS,
    duration,
  });
}

describe("M4 shared effects", () => {
  it("applies each approved permanent bonus once to the army controlled when resolved", () => {
    const first = { id: "b1", playerId: "alice", points: 1500 };
    const second = { id: "b2", playerId: "alice", points: 2000 };
    const third = { id: "b3", playerId: "bob", points: 2500 };
    const bonuses = applyPermanentBonus(
      applyPermanentBonus(
        applyPermanentBonus([], first, originalOwners),
        second,
        switchedOwners,
      ),
      third,
      switchedOwners,
    );
    expect(applyPermanentBonus(bonuses, first, switchedOwners)).toBe(bonuses);
    expect(() =>
      applyPermanentBonus(bonuses, { ...first, points: 2500 }, switchedOwners),
    ).toThrow(/conflicting/i);
    expect(() =>
      applyPermanentBonus(
        bonuses,
        { ...first, id: "b4", points: 1000 },
        switchedOwners,
      ),
    ).toThrow(/approved/i);
    expect(
      deriveArmyEconomy({ armyId: "red", allocations: [], bonuses, awards: [] })
        .paidAllowance,
    ).toBe(4000);
    expect(
      deriveArmyEconomy({
        armyId: "blue",
        allocations: [],
        bonuses,
        awards: [],
      }).paidAllowance,
    ).toBe(2000);
  });

  it("V29/V30: reserves late Secret access immediately and activates it for both sides at round start", () => {
    const late = {
      id: "secret-3",
      roundNumber: 3,
      afterFirstSequentialPlacement: true,
    };
    const initial = initialEffects();
    expect(canSelectSecretAccess(initial)).toBe(true);
    const selected = selectSecretAccess(initial, late);
    expect(hasSecretAccess(selected)).toBe(false);
    expect(canSelectSecretAccess(selected)).toBe(false);
    expect(() =>
      selectSecretAccess(selected, { ...late, id: "repeat" }),
    ).toThrow(/active or scheduled/i);
    expect(openEffectsRound(selected, 3).activated).toEqual([]);

    const opened = openEffectsRound(scoreEffectsRound(selected, 3, false), 4);
    expect(opened.activated).toEqual([
      {
        id: "secret-3",
        kind: "secret",
        selectedRound: 3,
        effectiveRound: 4,
        status: "activated",
      },
    ]);
    expect(hasSecretAccess(opened.state)).toBe(true);
    expect(canSelectSecretAccess(opened.state)).toBe(false);
    expect(openEffectsRound(opened.state, 4).activated).toEqual([]);
    expect(hasSecretAccess(scoreEffectsRound(opened.state, 4, false))).toBe(
      true,
    );
  });

  it("makes Secret access effective in the current round if first placement has not happened", () => {
    const state = selectSecretAccess(initialEffects(), {
      id: "secret-1",
      roundNumber: 1,
      afterFirstSequentialPlacement: false,
    });
    expect(hasSecretAccess(state)).toBe(true);
    expect(state.timed[0].effectiveRound).toBe(1);
  });

  it("preserves deferred physical directives in selection order and leaves them unexecuted if the match ends", () => {
    let state = initialEffects();
    for (const [id, kind] of [
      ["swap-1", "switch"],
      ["delegate", "delegation"],
      ["swap-2", "switch"],
      ["rotate", "boundary"],
    ] as const) {
      state = scheduleNextRoundEffect(state, { id, kind, roundNumber: 5 });
    }
    const next = openEffectsRound(scoreEffectsRound(state, 5, false), 6);
    expect(next.activated.map(({ id }) => id)).toEqual([
      "swap-1",
      "delegate",
      "swap-2",
      "rotate",
    ]);
    expect(openEffectsRound(next.state, 6).activated).toEqual([]);
    const terminal = scoreEffectsRound(state, 5, true);
    expect(terminal.timed).toHaveLength(4);
    expect(terminal.timed.every(({ status }) => status === "unexecuted")).toBe(
      true,
    );
    expect(openEffectsRound(terminal, 6).activated).toEqual([]);
  });

  it("V32: latest size wins permanently while flight and spin can coexist", () => {
    let state = physics(initialEffects(), "size-big", "big", 3);
    state = physics(state, "flying", "flight", 3);
    state = physics(state, "spinning", "spin", 2);
    state = physics(state, "size-small", "small");
    expect(activePhysics(state).map(({ kind }) => kind)).toEqual([
      "flight",
      "spin",
      "small",
    ]);
    expect(state.physics[0]).toMatchObject({
      status: "replaced",
      supersededBy: "size-small",
      remainingBattles: 3,
    });
    const afterBattle = scoreEffectsRound(state, 1, false);
    expect(activePhysics(afterBattle).map(({ kind }) => kind)).toEqual([
      "flight",
      "spin",
    ]);
    expect(afterBattle.physics.at(-1)).toMatchObject({
      status: "expired",
      remainingBattles: 0,
    });
  });

  it("refreshes from the new configured duration without stacking, and expires only on decisive results", () => {
    const first = physics(initialEffects(), "flight-1", "flight", 3);
    const afterFirstBattle = scoreEffectsRound(first, 1, false);
    expect(activePhysics(afterFirstBattle)[0].remainingBattles).toBe(2);
    const refreshed = physics(afterFirstBattle, "flight-2", "flight", 3);
    expect(refreshed.physics[0]).toMatchObject({
      status: "refreshed",
      supersededBy: "flight-2",
      remainingBattles: 2,
    });
    expect(
      activePhysics(refreshed).map(({ remainingBattles }) => remainingBattles),
    ).toEqual([3]);
    const afterSecondBattle = scoreEffectsRound(refreshed, 2, false);
    expect(activePhysics(afterSecondBattle)[0].remainingBattles).toBe(2);
    expect(scoreEffectsRound(afterSecondBattle, 2, false)).toBe(
      afterSecondBattle,
    );
  });

  it("rejects unsupported physics and duplicate effect identities before changing state", () => {
    const initial = initialEffects();
    expect(() =>
      activatePhysics(initial, {
        id: "unsupported",
        kind: "big",
        supported: [],
      }),
    ).toThrow(/unavailable/i);
    const active = physics(initial, "first", "big");
    expect(() => physics(active, "first", "small")).toThrow(/unused/i);
    expect(activePhysics(active).map(({ kind }) => kind)).toEqual(["big"]);
  });
});
