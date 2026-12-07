import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import {
  applyCandidate,
  candidateSchema,
  revealCandidate,
  selectionSessionSchema,
} from "../src/domain/candidate";
import { openObligation } from "../src/domain/obligations";
import type { WheelPool } from "../src/domain/selection";
import { MatchStore } from "../src/infrastructure/store";

it("AUD-B05: restores a reveal from storage and consumes it once across command IDs", async () => {
  const id = "session-test";
  const obligation = openObligation({
    id: "units-draw",
    rule: "ordinary-loss",
    poolId: "units",
    recipients: [{ kind: "player", id: "player" }],
    drawCount: 1,
    relationship: { kind: "independent" },
    dependencies: [],
    waiverAllowed: false,
  });
  const pool: WheelPool = {
    id: "units",
    entries: [
      {
        id: "unit",
        label: "Unit",
        baseWeight: 100,
        currentWeight: 100,
        enabled: true,
        removed: false,
        removalPolicy: "consume",
      },
    ],
  };
  const project = (history: unknown[]) => {
    const candidate =
      history.length > 1 ? candidateSchema.parse(history[1]) : null;
    return {
      id,
      revision: history.length,
      selection: candidate && applyCandidate(obligation, pool, candidate),
    };
  };
  let store = await MatchStore.open();
  const identity = (commandId: string, expectedRevision: number) => ({
    matchId: id,
    commandId,
    expectedRevision,
    command: { commandId, expectedRevision },
    project,
  });
  try {
    await store.append({
      ...identity("create", 0),
      propose: () => [{ matchId: id, commandId: "create", sequence: 1 }],
    });
    const random = vi.fn(() => 0);
    await store.append({
      ...identity("reveal", 1),
      propose: () => [],
      session: {
        expectedRevision: 0,
        update: (session) =>
          revealCandidate({
            id: "candidate",
            obligation,
            pool,
            session: selectionSessionSchema.parse(session),
            random,
          }),
      },
    });
    store.close();
    store = await MatchStore.open();
    const pending = await store.read(id, project);
    expect(pending.session.value).toMatchObject({
      candidate: { id: "candidate", entryId: "unit" },
    });
    expect(pending.state.revision).toBe(1);
    const confirm = (
      commandId: string,
      expectedRevision: number,
      sessionRevision: number,
    ) =>
      store.append({
        ...identity(commandId, expectedRevision),
        propose: (_, session) => {
          const candidate = selectionSessionSchema.parse(
            session.value,
          )?.candidate;
          if (candidate?.id !== "candidate")
            throw new Error("Candidate is no longer pending.");
          return [
            {
              matchId: id,
              commandId,
              sequence: expectedRevision + 1,
              candidate,
            },
          ];
        },
        project: (history) =>
          project(
            history.length > 1
              ? [history[0], (history[1] as { candidate: unknown }).candidate]
              : history,
          ),
        session: { expectedRevision: sessionRevision, update: () => null },
      });
    const result = await confirm("confirm", 1, 1);
    expect(result.state.selection).toMatchObject({
      obligation: {
        status: "resolved",
        committed: [{ candidateId: "candidate", entryId: "unit" }],
      },
      pool: { entries: [{ removed: true }] },
    });
    expect(result.session.value).toBeNull();
    await expect(confirm("confirm", 1, 1)).resolves.toMatchObject({
      appended: false,
    });
    await expect(confirm("late-confirm", 2, 2)).rejects.toThrow(
      "no longer pending",
    );
    expect(random).toHaveBeenCalledTimes(1);
  } finally {
    store.close();
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("tabs-horse");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
});
