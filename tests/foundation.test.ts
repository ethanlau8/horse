import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Controller } from "../src/application/controller";
import { decide, replay } from "../src/domain/match";
import { MatchStore } from "../src/infrastructure/store";

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const command = () => ({
  type: "create-match",
  id: uuid(1),
  matchId: uuid(2),
  expectedRevision: 0,
  players: [
    { id: uuid(3), name: "Alice" },
    { id: uuid(4), name: "Bob" },
  ],
  armies: [
    { id: uuid(5), color: "red", playerId: uuid(3) },
    { id: uuid(6), color: "blue", playerId: uuid(4) },
  ],
  battlefield: "Ancient Sandbox",
});
afterEach(async () => {
  await new Promise<void>((resolve, reject) => {
    const r = indexedDB.deleteDatabase("tabs-horse");
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error);
  });
});
describe("M1 foundation", () => {
  it("validates identities and replays deterministically", () => {
    const c = command();
    const event = decide(c);
    expect(replay([event])).toEqual(replay([event]));
    expect(() =>
      decide({
        ...c,
        armies: [c.armies[0], { ...c.armies[1], playerId: uuid(3) }],
      }),
    ).toThrow();
    expect(() => replay([{ ...event, sequence: 2 }])).toThrow();
  });
  it("commits, reloads, and rejects duplicate identities or stale creates", async () => {
    const store = await MatchStore.open();
    const c = command();
    const event = decide(c);
    const initial = await store.commit(event);
    expect(await store.commit(event)).toEqual(initial);
    expect(await store.load(c.matchId)).toEqual(initial);
    await expect(
      store.commit(decide({ ...c, battlefield: "Other" })),
    ).rejects.toThrow();
    await expect(store.commit(decide({ ...c, id: uuid(7) }))).rejects.toThrow();
    expect(await store.load(c.matchId)).toEqual(initial);
    store.close();
  });
  it("does not publish when persistence fails", async () => {
    const store = await MatchStore.open();
    const controller = new Controller(store);
    const listener = vi.fn();
    controller.subscribe(listener);
    await controller.create(command());
    await expect(
      controller.create({ ...command(), id: uuid(7) }),
    ).rejects.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
    store.close();
  });
  it("serializes competing writers", async () => {
    const a = await MatchStore.open();
    const b = await MatchStore.open();
    const c = command();
    const outcomes = await Promise.allSettled([
      a.commit(decide(c)),
      b.commit(decide({ ...c, id: uuid(7) })),
    ]);
    expect(outcomes.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await a.list()).toHaveLength(1);
    a.close();
    b.close();
  });
  it("appends ordered batches once and rejects stale or partial writes", async () => {
    const store = await MatchStore.open();
    try {
      const create = command();
      await store.commit(decide(create));
      const project = (history: unknown[]) => ({
        revision: history.length,
        history,
      });
      const batch = (
        number: number,
        expectedRevision: number,
        sequences: number[],
      ) => {
        const commandId = uuid(number);
        return {
          commandId,
          expectedRevision,
          matchId: create.matchId,
          command: { commandId, expectedRevision },
          project,
          propose: () =>
            sequences.map((sequence) => ({
              matchId: create.matchId,
              commandId,
              sequence,
            })),
        };
      };
      await expect(store.append(batch(7, 1, [2, 4]))).rejects.toThrow(
        "out of order",
      );
      const accepted = batch(8, 1, [2, 3]);
      const first = await store.append(accepted);
      expect(first).toMatchObject({ appended: true, state: { revision: 3 } });
      await expect(store.append(batch(9, 1, [2]))).rejects.toThrow("stale");
      expect(await store.append(accepted)).toEqual({
        appended: false,
        state: first.state,
        session: { revision: 0, value: null },
      });
    } finally {
      store.close();
    }
  });
});
