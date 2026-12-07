import { expect, it } from "vitest";
import { discardCandidate, revealCandidate } from "../src/domain/candidate";
import {
  activatePhysics,
  initialEffects,
  openEffectsRound,
  scheduleNextRoundEffect,
  scoreEffectsRound,
} from "../src/domain/effects";
import {
  createLifecycle,
  reduceLifecycle,
  type LifecycleAction,
} from "../src/domain/lifecycle";
import { openObligation } from "../src/domain/obligations";
import { prepareDistribution, type WheelPool } from "../src/domain/selection";
import {
  applyWheelSettings,
  roundSettingsAt,
  scheduleRoundSettings,
  type RoundSettingsHistory,
} from "../src/domain/wheel-settings";

const setup = () =>
  createLifecycle({
    playerIds: ["alice", "bob"],
    ownership: [
      { armyId: "red-army", color: "red", playerId: "alice" },
      { armyId: "blue-army", color: "blue", playerId: "bob" },
    ],
  });

const initial: RoundSettingsHistory = {
  initial: { sequence: "all-spins-before-placement", allocationPoints: 2500 },
  revisions: [],
};

it("AUD-B06: sequence and allocation start at the next initialized round and leave existing effects intact", () => {
  const roundOne = reduceLifecycle(setup(), {
    type: "start-match",
    firstPlayerId: "alice",
  });
  const effects = scheduleNextRoundEffect(
    activatePhysics(initialEffects(), {
      id: "flight",
      kind: "flight",
      supported: ["flight"],
      duration: 3,
    }),
    { id: "switch", kind: "switch", roundNumber: 1 },
  );
  const sequence = scheduleRoundSettings(initial, roundOne, "sequence", {
    sequence: "sequential",
  });
  const revised = scheduleRoundSettings(sequence, roundOne, "allocation", {
    allocationPoints: 1800,
  });

  expect(revised.revisions.map(({ effectiveRound }) => effectiveRound)).toEqual(
    [2, 2],
  );
  expect(roundSettingsAt(revised, 1)).toEqual({
    sequence: "all-spins-before-placement",
    allocationPoints: 2500,
  });
  expect(roundSettingsAt(revised, 2)).toEqual({
    sequence: "sequential",
    allocationPoints: 1800,
  });
  expect(roundSettingsAt(revised, 3)).toEqual(roundSettingsAt(revised, 2));
  expect(roundOne.rounds[0].allocations.map(({ points }) => points)).toEqual([
    2500, 2500,
  ]);
  const completeRound: LifecycleAction[] = [
    { type: "finish-preparation", roundNumber: 1 },
    {
      type: "confirm-placement",
      roundNumber: 1,
      armyId: "red-army",
      operatorPlayerId: "alice",
    },
    { type: "finish-intermission", roundNumber: 1 },
    {
      type: "confirm-placement",
      roundNumber: 1,
      armyId: "blue-army",
      operatorPlayerId: "bob",
    },
    { type: "confirm-readiness", roundNumber: 1 },
    {
      type: "report-result",
      roundNumber: 1,
      attemptNumber: 1,
      winningColor: "red",
    },
  ];
  const afterRoundOne = completeRound.reduce(reduceLifecycle, roundOne);
  const roundTwo = reduceLifecycle(
    {
      ...afterRoundOne,
      allocationPoints: roundSettingsAt(revised, 2).allocationPoints,
    },
    { type: "start-next-round", roundNumber: 1 },
  );
  expect(
    roundTwo.rounds.map(({ allocations }) =>
      allocations.map(({ points }) => points),
    ),
  ).toEqual([
    [2500, 2500],
    [1800, 1800],
  ]);
  const opened = openEffectsRound(scoreEffectsRound(effects, 1, false), 2);
  expect(opened.state.physics).toEqual([
    {
      id: "flight",
      kind: "flight",
      configuredDuration: 3,
      remainingBattles: 2,
      status: "active",
    },
  ]);
  expect(opened.activated[0]).toMatchObject({
    id: "switch",
    effectiveRound: 2,
    status: "activated",
  });
});

it("rejects a setup-only choice, invalid points, duplicate revisions and any active-match edit before the first round", () => {
  const lifecycle = setup();
  const roundOne = reduceLifecycle(lifecycle, {
    type: "start-match",
    firstPlayerId: "alice",
  });
  const changed = scheduleRoundSettings(initial, roundOne, "id", {
    allocationPoints: 3100,
  });
  expect(() =>
    scheduleRoundSettings(changed, roundOne, "id", { allocationPoints: 3200 }),
  ).toThrow(/already exists/);
  expect(() =>
    scheduleRoundSettings(initial, lifecycle, "pre-start", {
      allocationPoints: 3200,
    }),
  ).toThrow(/active match/);
  for (const change of [
    { poolOwner: "player" },
    { allocationPoints: 0.25 },
    { sequence: "other" },
    {},
  ]) {
    expect(() =>
      scheduleRoundSettings(initial, roundOne, "change", change),
    ).toThrow();
  }
});

const pool = (): WheelPool => ({
  id: "warriors:shared",
  entries: [
    {
      id: "viking",
      label: "Viking",
      currentWeight: 100,
      baseWeight: 100,
      enabled: true,
      removed: false,
      removalPolicy: "consume",
    },
    {
      id: "ancient",
      label: "Ancient",
      currentWeight: 260,
      baseWeight: 100,
      enabled: false,
      removed: true,
      removalPolicy: "consume",
    },
    {
      id: "wacky-referral",
      label: "Wheel of Wacky",
      currentWeight: 100,
      baseWeight: 100,
      enabled: false,
      removed: false,
      removalPolicy: "retain",
    },
  ],
});
const supportedEntryIds = ["viking", "ancient"];
const controls = { session: null, supportedEntryIds };

it("AUD-B06: frozen or committed distributions survive; edits require explicit discard and affect future draws", () => {
  const source = pool();
  const edit = {
    type: "set-current-weight",
    poolId: source.id,
    entryId: "viking",
    weight: 400,
  };
  const obligation = openObligation({
    id: "recruitment",
    rule: "ordinary-recruitment",
    poolId: source.id,
    recipients: [{ kind: "player", id: "alice" }],
    drawCount: 1,
    relationship: { kind: "independent" },
    dependencies: [],
    waiverAllowed: false,
  });
  const session = revealCandidate({
    id: "revealed",
    obligation,
    pool: source,
    session: null,
    random: () => 0,
  });
  const frozen = session.candidate!.prepared.distribution;
  expect(() =>
    applyWheelSettings(source, edit, { ...controls, session }),
  ).toThrow(/Explicitly discard/);
  const discarded = discardCandidate(session, "revealed", false);
  const updated = applyWheelSettings(source, edit, {
    ...controls,
    session: discarded,
  });
  expect(prepareDistribution(updated)).toMatchObject({
    distribution: { entries: [{ entryId: "viking", weight: 400 }] },
  });
  expect(frozen.entries).toEqual([{ entryId: "viking", weight: 100 }]);
  expect(source.entries[0].currentWeight).toBe(100);
});

it("scopes edits to the named pool and keeps disabling, removing and restoring different operations", () => {
  const source = pool();
  expect(() =>
    applyWheelSettings(
      source,
      {
        type: "set-availability",
        poolId: source.id,
        entryId: "wacky-referral",
        enabled: true,
      },
      controls,
    ),
  ).toThrow(/unavailable/);
  expect(() =>
    applyWheelSettings(
      source,
      {
        type: "restore-entry",
        poolId: "warriors:player:bob",
        entryId: "ancient",
      },
      controls,
    ),
  ).toThrow(/another wheel pool/);
  const changedBase = applyWheelSettings(
    source,
    {
      type: "set-base-weight",
      poolId: source.id,
      entryId: "ancient",
      weight: 125,
    },
    controls,
  );
  expect(changedBase.entries[1]).toMatchObject({
    baseWeight: 125,
    currentWeight: 260,
    enabled: false,
    removed: true,
  });
  const restored = applyWheelSettings(
    changedBase,
    { type: "restore-entry", poolId: source.id, entryId: "ancient" },
    controls,
  );
  expect(restored.entries[1]).toMatchObject({
    baseWeight: 125,
    currentWeight: 125,
    enabled: false,
    removed: false,
  });
  const enabled = applyWheelSettings(
    restored,
    {
      type: "set-availability",
      poolId: source.id,
      entryId: "ancient",
      enabled: true,
    },
    controls,
  );
  expect(prepareDistribution(enabled)).toMatchObject({
    distribution: { totalWeight: 225 },
  });
});
