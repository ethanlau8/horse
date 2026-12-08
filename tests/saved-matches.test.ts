import "fake-indexeddb/auto";
import { expect, it, vi } from "vitest";
import { PlayController } from "../src/application/play-controller";
import { SavedMatches } from "../src/application/saved-matches";
import { MatchStore } from "../src/infrastructure/store";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

it("imports, protects existing matches, copies without drawing, and keeps the restored candidate confirmable", async () => {
  const store = await MatchStore.open();
  try {
    let identifier = 100;
    const random = vi.fn(() => 0);
    const controller = new PlayController(store, random);
    const backups = new SavedMatches(store, () => id(identifier++));
    const setup = {
      type: "create-match",
      id: id(1),
      matchId: id(2),
      expectedRevision: 0,
      battlefield: "Sandbox",
      players: [
        { id: id(3), name: "Red" },
        { id: id(4), name: "Blue" },
      ],
      armies: [
        { id: id(5), color: "red", playerId: id(3) },
        { id: id(6), color: "blue", playerId: id(4) },
      ],
    };
    const initial = await controller.create(setup);
    const run = (
      view: Awaited<ReturnType<PlayController["load"]>>,
      n: number,
      action: unknown,
    ) =>
      controller.execute({
        id: id(n),
        matchId: view.state.id,
        expectedRevision: view.state.revision,
        expectedSessionRevision: view.sessionRevision,
        action,
      });
    const started = await run(initial, 7, {
      type: "opening-initiative",
      method: "manual",
      firstPlayerId: id(3),
    });
    const pending = await run(started, 8, { type: "reveal-draw" });
    const json = await backups.export(id(2), "2026-12-07T08:00:00.000Z");
    await expect(backups.import(json, "new")).rejects.toThrow("already exists");
    await expect(backups.import("{}", "copy")).rejects.toThrow();
    const copied = await backups.import(json, "copy");
    const restored = await controller.load(copied.id);
    expect(copied.id).not.toBe(initial.state.id);
    expect(restored.session).toEqual(pending.session);
    expect(random).toHaveBeenCalledTimes(1);
    const after = await run(restored, 9, {
      type: "confirm-draw",
      candidateId: restored.session?.candidate?.id,
    });
    expect(after.session).toBeNull();
    expect((await controller.load(id(2))).session).toEqual(pending.session);
    await expect(
      backups.delete(id(2), pending.state.revision, 0),
    ).rejects.toThrow("changed");
    await backups.delete(
      id(2),
      pending.state.revision,
      pending.sessionRevision,
    );
    expect((await controller.list()).matches.map((match) => match.id)).toEqual([
      copied.id,
    ]);
    await expect(controller.create(setup)).rejects.toThrow("deleted");
    const recoveredOriginal = await backups.import(json, "new");
    expect(recoveredOriginal.id).toBe(id(2));
    expect((await controller.load(id(2))).session).toEqual(pending.session);
    const copiedJson = await backups.export(
      copied.id,
      "2026-12-07T08:00:00.000Z",
    );
    store.close();
    await deleteDatabase();
    const clean = await MatchStore.open();
    try {
      const recovered = await new SavedMatches(clean, () =>
        id(identifier++),
      ).import(copiedJson, "new");
      expect(recovered).toEqual(after.state);
    } finally {
      clean.close();
    }
  } finally {
    store.close();
    await deleteDatabase();
  }
});

function deleteDatabase() {
  return new Promise<void>((resolve, reject) => {
    const deletion = indexedDB.deleteDatabase("tabs-horse");
    deletion.onsuccess = () => resolve();
    deletion.onerror = () => reject(deletion.error);
  });
}
