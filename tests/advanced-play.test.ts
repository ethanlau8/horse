import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { PlayController } from "../src/application/play-controller";
import { currentRound, placementFor } from "../src/domain/lifecycle";
import { nextDraw, pendingSupplement } from "../src/domain/play";
import { prepareDistribution } from "../src/domain/selection";
import { MatchStore } from "../src/infrastructure/store";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function withMatch(
  test: (context: Awaited<ReturnType<typeof play>>) => Promise<void>,
  roundSequence?: "sequential",
) {
  const store = await MatchStore.open();
  try {
    await test(await play(store, roundSequence));
  } finally {
    store.close();
    await new Promise<void>((resolve, reject) => {
      const deletion = indexedDB.deleteDatabase("tabs-horse");
      deletion.onsuccess = () => resolve();
      deletion.onerror = () => reject(deletion.error);
    });
  }
}

async function play(store: MatchStore, roundSequence?: "sequential") {
  let sequence = 20;
  let random = 0;
  const controller = new PlayController(store, () => random);
  const red = id(3),
    blue = id(4),
    redArmy = id(5),
    blueArmy = id(6);
  let saved = await controller.create({
    type: "create-match",
    id: id(1),
    matchId: id(2),
    expectedRevision: 0,
    battlefield: "Sandbox",
    players: [
      { id: red, name: "Red" },
      { id: blue, name: "Blue" },
    ],
    armies: [
      { id: redArmy, color: "red", playerId: red },
      { id: blueArmy, color: "blue", playerId: blue },
    ],
  });
  async function execute(action: unknown) {
    saved = await controller.execute({
      id: id(sequence++),
      matchId: saved.state.id,
      expectedRevision: saved.state.revision,
      expectedSessionRevision: saved.sessionRevision,
      action,
    });
    return saved;
  }
  async function draw(entryId?: string) {
    const value = nextDraw(saved.state)!;
    const prepared = prepareDistribution(value.pool, {
      ...value.context,
      excludedEntryIds: [
        ...value.context.excludedEntryIds,
        ...value.obligation.excludedEntryIds,
      ],
    });
    if (prepared.status !== "ready")
      throw new Error("Expected a drawable pool.");
    const index = entryId
      ? prepared.distribution.entries.findIndex(
          (entry) => entry.entryId === entryId,
        )
      : 0;
    expect(index, entryId).toBeGreaterThanOrEqual(0);
    random = prepared.distribution.entries
      .slice(0, index)
      .reduce((offset, entry) => offset + entry.weight, 0);
    await execute({ type: "reveal-draw" });
    const candidate = saved.session?.candidate;
    expect(candidate?.entryId).toBe(
      prepared.distribution.entries[index].entryId,
    );
    saved = await controller.load(saved.state.id);
    await execute({ type: "confirm-draw", candidateId: candidate?.id });
  }
  async function place() {
    const { lifecycle } = saved.state;
    const round = currentRound(lifecycle)!;
    const first = round.phase === "first-placement";
    const army = lifecycle.ownership.find(
      ({ playerId }) => playerId === round.priority[first ? 0 : 1],
    )!;
    await execute({
      type: "confirm-placement",
      roundNumber: round.number,
      armyId: army.armyId,
      operatorPlayerId: placementFor(lifecycle, army.armyId).operatorPlayerId,
    });
  }
  async function winRound(roundNumber: number) {
    if (currentRound(saved.state.lifecycle)?.phase === "first-placement")
      await place();
    await place();
    await execute({ type: "confirm-readiness", roundNumber });
    await execute({
      type: "report-result",
      roundNumber,
      attemptNumber: 1,
      winningColor: "red",
    });
    await execute({ type: "start-next-round", roundNumber });
  }
  await execute({
    type: "opening-initiative",
    advanced: true,
    method: "manual",
    firstPlayerId: red,
    roundSequence,
  });
  return {
    execute,
    draw,
    place,
    winRound,
    state: () => saved.state,
    reload: async () => {
      saved = await controller.load(saved.state.id);
    },
    red,
    blue,
    redArmy,
    blueArmy,
  };
}

it("commits five extra units then the independent ordinary sixth, with refresh-safe awards on final ownership", async () =>
  withMatch(async (match) => {
    await match.draw("ancient");
    await match.draw("dynasty");
    await match.winRound(1);
    await match.draw("farmer");
    await match.draw("medieval");
    await match.draw();
    await match.winRound(2);
    await match.draw("wacky-referral");
    await match.draw("switch-armies");
    expect(nextDraw(match.state())?.obligation.excludedEntryIds).toContain(
      "wacky-referral",
    );
    await match.draw("pirate");
    expect(nextDraw(match.state())?.kind).toBe("losers");
    await match.draw("five-units");
    for (let i = 0; i < 5; i++) {
      expect(nextDraw(match.state())?.obligation.rule).toBe(
        "five-random-units",
      );
      await match.draw();
    }
    await match.draw("spooky");
    expect(nextDraw(match.state())?.obligation.rule).toBe("ordinary-loss");
    await match.draw();
    expect(match.state().usedLossRounds).toEqual([1, 2]);
    expect(
      match.state().awards.filter(({ status }) => status === "pending"),
    ).toHaveLength(6);
    expect(
      match
        .state()
        .awards.filter(({ status }) => status === "pending")
        .every(
          (award) =>
            award.status === "pending" && award.armyId === match.redArmy,
        ),
    ).toBe(true);
    expect(
      match.state().awards.find(({ status }) => status === "deployed"),
    ).toMatchObject({ armyId: match.blueArmy });
  }));

it("keeps a boundary instruction pending across reopen and applies bilateral Flag Bearers once", async () =>
  withMatch(async (match) => {
    await match.draw("wacky-referral");
    await match.draw("rotate-boundary");
    await match.draw("ancient");
    await match.draw("wacky-referral");
    await match.draw("flag-bearers");
    await match.draw("dynasty");
    const [instructionId] = match.state().special.boundaries;
    expect(currentRound(match.state().lifecycle)?.phase).toBe("preparation");
    expect(match.state().awards).toHaveLength(2);
    await match.reload();
    expect(match.state().special.boundaries).toEqual([instructionId]);
    await match.execute({ type: "ack-boundary", id: instructionId });
    await expect(
      match.execute({ type: "ack-boundary", id: instructionId }),
    ).rejects.toThrow("not pending");
    expect(currentRound(match.state().lifecycle)?.phase).toBe(
      "first-placement",
    );
    expect(
      match
        .state()
        .awards.every(
          (award) =>
            award.unitId === "legacy:flag-bearer" && award.quantity === 3,
        ),
    ).toBe(true);
  }));

it("opens second-player draws only after placement and defers a late switch", async () =>
  withMatch(async (match) => {
    await match.draw("ancient");
    expect(nextDraw(match.state())).toBeUndefined();
    expect(currentRound(match.state().lifecycle)?.phase).toBe(
      "first-placement",
    );
    await expect(match.execute({ type: "reveal-draw" })).rejects.toThrow();
    await match.place();
    await match.reload();
    expect(nextDraw(match.state())?.obligation.recipients).toEqual([
      { kind: "player", id: match.blue },
    ]);
    await match.draw("wacky-referral");
    await match.draw("switch-armies");
    await match.draw("dynasty");
    expect(match.state().lifecycle.ownership[0].playerId).toBe(match.red);
    expect(match.state().effects.timed).toMatchObject([
      { kind: "switch", effectiveRound: 2, status: "scheduled" },
    ]);
    await match.winRound(1);
    expect(match.state().lifecycle.ownership[0].playerId).toBe(match.blue);
    expect(nextDraw(match.state())?.obligation.recipients).toEqual([
      { kind: "player", id: match.red },
    ]);
  }, "sequential"));

it("requires only supplemental awards for the locked army before second placement", async () =>
  withMatch(async (match) => {
    await match.draw("ancient");
    await match.place();
    await match.draw("wacky-referral");
    await match.draw("flag-bearers");
    await match.draw("dynasty");
    await match.reload();
    const supplement = pendingSupplement(match.state());
    expect(supplement?.army.armyId).toBe(match.redArmy);
    expect(supplement?.awards).toMatchObject([{ quantity: 3 }]);
    expect(currentRound(match.state().lifecycle)?.phase).toBe("intermission");
    await expect(
      match.execute({
        type: "confirm-supplement",
        operatorPlayerId: match.blue,
      }),
    ).rejects.toThrow("assigned operator");
    await match.execute({
      type: "confirm-supplement",
      operatorPlayerId: match.red,
    });
    expect(currentRound(match.state().lifecycle)?.phase).toBe(
      "second-placement",
    );
    expect(match.state().awards).toEqual([
      expect.objectContaining({ armyId: match.redArmy, status: "deployed" }),
      expect.objectContaining({ armyId: match.blueArmy, status: "pending" }),
    ]);
  }, "sequential"));
