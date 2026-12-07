import { z } from "zod";
import type { SelectionSession } from "./candidate";
import { currentRound, matchWinner, type Lifecycle } from "./lifecycle";
import { restoreWheelEntry, type WheelPool } from "./selection";

const id = z.string().min(1);
const points = z.int().nonnegative();
const sequence = z.enum(["all-spins-before-placement", "sequential"]);

export const roundSettingsSchema = z.strictObject({
  sequence,
  allocationPoints: points,
});
export type RoundSettings = Readonly<z.infer<typeof roundSettingsSchema>>;

const roundSettingsChangeSchema = roundSettingsSchema
  .partial()
  .refine(
    ({ sequence, allocationPoints }) =>
      sequence !== undefined || allocationPoints !== undefined,
    "A round settings revision must change sequence or allocation",
  );

export const roundSettingsRevisionSchema = z.strictObject({
  id,
  effectiveRound: z.int().min(2),
  change: roundSettingsChangeSchema,
});
export type RoundSettingsRevision = Readonly<
  z.infer<typeof roundSettingsRevisionSchema>
>;

export type RoundSettingsHistory = Readonly<{
  initial: RoundSettings;
  revisions: readonly RoundSettingsRevision[];
}>;

/** Capture the next round boundary without changing any initialized round. */
export function scheduleRoundSettings(
  history: RoundSettingsHistory,
  lifecycle: Lifecycle,
  revisionId: string,
  change: unknown,
): RoundSettingsHistory {
  const activeRound = currentRound(lifecycle);
  if (!activeRound || matchWinner(lifecycle)) {
    throw new Error(
      "Only an active match can schedule a round settings revision",
    );
  }
  if (history.revisions.some(({ id }) => id === revisionId)) {
    throw new Error("Round settings revision already exists");
  }
  const revision = roundSettingsRevisionSchema.parse({
    id: revisionId,
    effectiveRound: activeRound.number + 1,
    change,
  });
  if (
    (history.revisions.at(-1)?.effectiveRound ?? 1) > revision.effectiveRound
  ) {
    throw new Error("Round settings revision is out of order");
  }
  return { ...history, revisions: [...history.revisions, revision] };
}

/** Query the configuration at round initialization; later revisions cannot affect it. */
export function roundSettingsAt(
  history: RoundSettingsHistory,
  roundNumber: number,
): RoundSettings {
  if (!Number.isSafeInteger(roundNumber) || roundNumber < 1) {
    throw new Error("Round number must be a positive whole number");
  }
  let settings = history.initial;
  for (const { effectiveRound, change } of history.revisions) {
    if (effectiveRound > roundNumber) break;
    settings = {
      sequence: change.sequence ?? settings.sequence,
      allocationPoints: change.allocationPoints ?? settings.allocationPoints,
    };
  }
  return settings;
}

const scope = { poolId: id, entryId: id };
export const wheelSettingsEditSchema = z.discriminatedUnion("type", [
  z.strictObject({
    ...scope,
    type: z.literal("set-current-weight"),
    weight: points,
  }),
  z.strictObject({
    ...scope,
    type: z.literal("set-base-weight"),
    weight: points,
  }),
  z.strictObject({
    ...scope,
    type: z.literal("set-availability"),
    enabled: z.boolean(),
  }),
  z.strictObject({
    ...scope,
    type: z.literal("restore-entry"),
    weightMode: z.enum(["base", "accumulated"]).default("base"),
  }),
]);
export type WheelSettingsEdit = z.infer<typeof wheelSettingsEditSchema>;

/** Apply a validated edit to the named pool, preserving all past distributions. */
export function applyWheelSettings(
  pool: WheelPool,
  editInput: unknown,
  controls: {
    session: SelectionSession;
    /** Entries supported by the saved ruleset and platform before host overrides. */
    supportedEntryIds: readonly string[];
  },
): WheelPool {
  const edit = wheelSettingsEditSchema.parse(editInput);
  if (edit.poolId !== pool.id)
    throw new Error("Edit belongs to another wheel pool");
  if (controls.session?.candidate?.prepared.distribution.poolId === pool.id) {
    throw new Error(
      "Explicitly discard the revealed candidate before editing its wheel pool",
    );
  }
  const existing = pool.entries.find(({ id }) => id === edit.entryId);
  if (!existing) throw new Error("Unknown wheel entry");

  if (edit.type === "restore-entry")
    return restoreWheelEntry(pool, existing.id, edit.weightMode);
  if (
    edit.type === "set-availability" &&
    edit.enabled &&
    !controls.supportedEntryIds.includes(existing.id)
  ) {
    throw new Error(
      "This outcome is unavailable under the match ruleset or platform",
    );
  }

  const patch =
    edit.type === "set-current-weight"
      ? { currentWeight: edit.weight }
      : edit.type === "set-base-weight"
        ? { baseWeight: edit.weight }
        : { enabled: edit.enabled };
  return {
    ...pool,
    entries: pool.entries.map((entry) =>
      entry.id === existing.id ? { ...entry, ...patch } : entry,
    ),
  };
}
