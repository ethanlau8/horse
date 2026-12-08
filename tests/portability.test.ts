import { describe, expect, it, vi } from "vitest";
import {
  encodeMatchExport,
  parseMatchExport,
  type MatchExport,
} from "../src/application/portability";
import { discardCandidate, revealCandidate } from "../src/domain/candidate";
import { decide } from "../src/domain/match";
import { nextDraw, ordinarySnapshot, replayPlay } from "../src/domain/play";

const uuid = (suffix: number) =>
  `00000000-0000-4000-8000-${String(suffix).padStart(12, "0")}`;
const exportedAt = "2026-04-02T03:04:05.000Z";
const matchId = uuid(1);
const redPlayer = uuid(3);
const bluePlayer = uuid(4);
const initial = decide({
  type: "create-match",
  id: uuid(2),
  matchId,
  expectedRevision: 0,
  players: [
    { id: redPlayer, name: "Red" },
    { id: bluePlayer, name: "Blue" },
  ],
  armies: [
    { id: uuid(5), color: "red", playerId: redPlayer },
    { id: uuid(6), color: "blue", playerId: bluePlayer },
  ],
  battlefield: "Sandbox",
});
const play = (sequence: number, suffix: number, payload: unknown) => ({
  type: "match-played",
  id: uuid(suffix),
  commandId: uuid(suffix),
  matchId,
  sequence,
  payload,
});

function initialized(advanced = false) {
  return [
    initial,
    play(2, 7, {
      type: "opening-resolved",
      method: "manual",
      firstPlayerId: redPlayer,
      ruleset: ordinarySnapshot(advanced),
    }),
  ];
}

function revealEntry(history: unknown[], entryId: string, candidateId: string) {
  const draw = nextDraw(replayPlay(history))!;
  const random = vi.fn(() => 0);
  const first = revealCandidate({
    id: candidateId,
    ...draw,
    session: null,
    random,
  });
  const index = first.candidate!.prepared.distribution.entries.findIndex(
    (entry) => entry.entryId === entryId,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  const offset = first
    .candidate!.prepared.distribution.entries.slice(0, index)
    .reduce((total, entry) => total + entry.weight, 0);
  return revealCandidate({
    id: candidateId,
    ...draw,
    session: null,
    random: () => offset,
  });
}

function pendingMatch() {
  const history = initialized();
  const draw = nextDraw(replayPlay(history))!;
  const random = vi.fn(() => 0);
  const first = revealCandidate({
    id: uuid(8),
    ...draw,
    session: null,
    random,
  });
  const rejected = discardCandidate(first, first.candidate!.id, true);
  const second = revealCandidate({
    id: uuid(9),
    ...draw,
    session: rejected,
    random,
  });
  return { history, pendingSession: { revision: 2, value: second }, random };
}

describe("portable match files", () => {
  it("round-trips a foundation save without inventing opening settings", () => {
    const history = [initial];
    const { envelope, state } = parseMatchExport(
      encodeMatchExport({
        history,
        pendingSession: { revision: 0, value: null },
        exportedAt,
      }),
    );
    expect(state).toEqual(replayPlay(history));
    expect(envelope).toMatchObject({
      format: "tabs-horse-match",
      schemaVersion: 1,
      match: { id: matchId, revision: 1 },
      rulesetVersion: null,
      catalogueVersion: null,
      ruleset: null,
      catalogue: null,
      history,
    });
  });

  it("retains the initialized ruleset and exact provisional result, odds, and exclusions without drawing again", () => {
    const { history, pendingSession, random } = pendingMatch();
    const { envelope, state } = parseMatchExport(
      encodeMatchExport({ history, pendingSession, exportedAt }),
    );
    expect(state).toEqual(replayPlay(history));
    expect(envelope.pendingSession).toEqual(pendingSession);
    expect(envelope.ruleset).toEqual(ordinarySnapshot());
    expect(envelope.catalogue?.units).toEqual(ordinarySnapshot().units);
    expect(nextDraw(state)?.pool.entries.every(({ removed }) => !removed)).toBe(
      true,
    );
    expect(random).toHaveBeenCalledTimes(2);
  });

  it("replays accepted draws and rejects reintroducing their former provisional candidate", () => {
    const { history, pendingSession } = pendingMatch();
    const candidate = pendingSession.value.candidate!;
    const committed = [
      ...history,
      play(3, 10, { type: "candidate-confirmed", candidate }),
    ];
    const restored = parseMatchExport(
      encodeMatchExport({
        history: committed,
        pendingSession: { revision: 3, value: null },
        exportedAt,
      }),
    );
    expect(
      restored.state.pools.warriors.entries.find(
        ({ id }) => id === candidate.entryId,
      )?.removed,
    ).toBe(true);
    expect(restored.state.obligations[0].status).toBe("resolved");
    const imported = { ...restored.envelope, pendingSession };
    expect(() => parseMatchExport(JSON.stringify(imported))).toThrow(
      /next draw|uncommitted draw/,
    );
  });

  it("rejects unsupported schema, invalid history, and forged reference data", () => {
    const { history, pendingSession } = pendingMatch();
    const json = encodeMatchExport({ history, pendingSession, exportedAt });
    const read = (): MatchExport => JSON.parse(json);
    expect(() => parseMatchExport("{")).toThrow("not valid JSON");
    expect(() =>
      parseMatchExport(JSON.stringify({ ...read(), schemaVersion: 2 })),
    ).toThrow("unsupported format version");
    expect(() =>
      parseMatchExport(
        JSON.stringify({ ...read(), match: { id: uuid(12), revision: 2 } }),
      ),
    ).toThrow("identity or revision");
    const reversed = read();
    reversed.history.reverse();
    expect(() => parseMatchExport(JSON.stringify(reversed))).toThrow();
    const corrupted = read();
    corrupted.catalogue!.units[0].cost += 1;
    expect(() => parseMatchExport(JSON.stringify(corrupted))).toThrow(
      "does not match the committed opening",
    );
  });

  it("rejects a plausible but changed subset of a frozen wheel", () => {
    const { history, pendingSession } = pendingMatch();
    const encoded = encodeMatchExport({ history, pendingSession, exportedAt });
    const forged: MatchExport = JSON.parse(encoded);
    const distribution =
      forged.pendingSession.value!.candidate!.prepared.distribution;
    const removed = distribution.entries.pop()!;
    distribution.totalWeight -= removed.weight;
    expect(() => parseMatchExport(JSON.stringify(forged))).toThrow(
      "different frozen distribution",
    );
  });

  it("preserves an advanced effect and a pending candidate with its contextual exclusion", () => {
    const history: unknown[] = initialized(true);
    for (const [index, entryId] of [
      "wacky-referral",
      "secret-always",
      "ancient",
      "wacky-referral",
    ].entries()) {
      const candidate = revealEntry(
        history,
        entryId,
        uuid(20 + index),
      ).candidate;
      history.push(
        play(history.length + 1, 30 + index, {
          type: "candidate-confirmed",
          candidate,
        }),
      );
    }
    const value = revealEntry(history, "flag-bearers", uuid(40));
    const pendingSession = { revision: 9, value };
    const restored = parseMatchExport(
      encodeMatchExport({ history, pendingSession, exportedAt }),
    );
    expect(restored.envelope.rulesetVersion).toBe("events-v0.3-m4");
    expect(restored.envelope.pendingSession).toEqual(pendingSession);
    expect(nextDraw(restored.state)?.context.excludedEntryIds).toContain(
      "secret-always",
    );
    expect(
      value.candidate!.prepared.distribution.entries.some(
        ({ entryId }) => entryId === "secret-always",
      ),
    ).toBe(false);
  });
});
