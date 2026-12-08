import { z } from "zod";
import { version as applicationVersion } from "../../package.json";
import { selectionSessionSchema } from "../domain/candidate";
import { eventSchema } from "../domain/match";
import {
  nextDraw,
  playEventSchema,
  replayPlay,
  type PlayState,
} from "../domain/play";
import { prepareDistribution } from "../domain/selection";

const format = "tabs-horse-match";
const schemaVersion = 1;
const text = z.string().min(1);

const historySchema = z.array(z.union([eventSchema, playEventSchema])).min(1);
const pendingSchema = z.strictObject({
  revision: z.int().nonnegative(),
  value: selectionSessionSchema,
});
const unitSchema = z.strictObject({
  id: text,
  cost: z.int().nonnegative(),
  catalogueVersion: text,
});
const matchSchema = z.strictObject({
  id: z.uuid(),
  revision: z.int().positive(),
});
const envelopeSchema = z.strictObject({
  format: z.literal(format),
  schemaVersion: z.literal(schemaVersion),
  applicationVersion: text,
  rulesetVersion: text.nullable(),
  catalogueVersion: text.nullable(),
  exportedAt: z.iso.datetime({ offset: true }),
  match: matchSchema,
  ruleset: z.unknown(),
  catalogue: z
    .strictObject({ version: text, units: z.array(unitSchema).min(1) })
    .nullable(),
  history: historySchema,
  pendingSession: pendingSchema,
});

export type MatchExport = z.infer<typeof envelopeSchema>;

function comparable(value: unknown): string | undefined {
  return JSON.stringify(value, (_, item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.entries(item).sort(([left], [right]) =>
        left < right ? -1 : left > right ? 1 : 0,
      ),
    );
  });
}

function references(state: PlayState) {
  const ruleset = state.opening?.ruleset ?? null;
  if (!ruleset)
    return {
      rulesetVersion: null,
      catalogueVersion: null,
      ruleset,
      catalogue: null,
    };

  const [firstUnit] = ruleset.units;
  const unitIds = new Set(ruleset.units.map(({ id }) => id));
  if (
    !firstUnit ||
    unitIds.size !== ruleset.units.length ||
    ruleset.units.some(
      ({ catalogueVersion }) => catalogueVersion !== firstUnit.catalogueVersion,
    )
  ) {
    throw new Error(
      "The saved catalogue has inconsistent unit identities or versions.",
    );
  }
  for (const definitions of Object.values(ruleset.wheels)) {
    for (const { operation } of definitions) {
      const referenced =
        operation.type === "choose-unit-award"
          ? operation.choices.map(({ unitId }) => unitId)
          : "unitId" in operation
            ? [operation.unitId]
            : [];
      if (referenced.some((unitId) => !unitIds.has(unitId)))
        throw new Error("A saved wheel references a missing catalogue unit.");
    }
  }
  return {
    rulesetVersion: ruleset.version,
    catalogueVersion: firstUnit.catalogueVersion,
    ruleset,
    catalogue: { version: firstUnit.catalogueVersion, units: ruleset.units },
  };
}

function validatePending(
  state: PlayState,
  { revision, value }: MatchExport["pendingSession"],
  history: MatchExport["history"],
) {
  if (!value) return;
  const draw = nextDraw(state);
  if (revision === 0 || !draw || draw.obligation.id !== value.obligationId)
    throw new Error("The saved wheel session does not match the next draw.");

  const entryIds = new Set(draw.pool.entries.map(({ id }) => id));
  const exclusions = new Set(value.excludedEntryIds);
  if (
    exclusions.size !== value.excludedEntryIds.length ||
    [...exclusions].some((id) => !entryIds.has(id))
  )
    throw new Error("The saved wheel session has invalid exclusions.");

  const { candidate } = value;
  if (!candidate) return;
  if (
    candidate.obligationId !== draw.obligation.id ||
    history.some(
      (event) =>
        event.commandId === candidate.id ||
        (event.type === "match-played" &&
          event.payload.type === "candidate-confirmed" &&
          event.payload.candidate.id === candidate.id),
    )
  ) {
    throw new Error(
      "The saved wheel candidate does not match an uncommitted draw.",
    );
  }
  const expected = prepareDistribution(draw.pool, {
    ...draw.context,
    excludedEntryIds: [
      ...draw.context.excludedEntryIds,
      ...draw.obligation.excludedEntryIds,
      ...exclusions,
    ],
  });
  if (
    expected.status !== "ready" ||
    comparable(expected) !== comparable(candidate.prepared) ||
    !expected.distribution.entries.some(
      ({ entryId }) => entryId === candidate.entryId,
    )
  ) {
    throw new Error(
      "The saved wheel candidate has a different frozen distribution.",
    );
  }
}

export function encodeMatchExport(input: {
  history: readonly unknown[];
  pendingSession: unknown;
  exportedAt: string;
}): string {
  const history = historySchema.parse(input.history);
  const state = replayPlay(history);
  const envelope = envelopeSchema.parse({
    format,
    schemaVersion,
    applicationVersion,
    exportedAt: input.exportedAt,
    match: { id: state.id, revision: state.revision },
    ...references(state),
    history,
    pendingSession: input.pendingSession,
  });
  validatePending(state, envelope.pendingSession, history);
  return JSON.stringify(envelope, null, 2);
}

export function parseMatchExport(json: string): {
  envelope: MatchExport;
  state: PlayState;
} {
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    throw new Error("The match file is not valid JSON.");
  }
  const header = z
    .object({ format: z.literal(format), schemaVersion: z.int() })
    .safeParse(input);
  if (!header.success)
    throw new Error("This JSON file is not a TABS HORSE match.");
  if (header.data.schemaVersion !== schemaVersion)
    throw new Error("This match file uses an unsupported format version.");
  const envelope = envelopeSchema.parse(input);
  const state = replayPlay(envelope.history);
  if (
    state.id !== envelope.match.id ||
    state.revision !== envelope.match.revision
  )
    throw new Error(
      "The match identity or revision does not match its history.",
    );
  const expected = references(state);
  if (
    envelope.rulesetVersion !== expected.rulesetVersion ||
    envelope.catalogueVersion !== expected.catalogueVersion ||
    comparable(envelope.ruleset) !== comparable(expected.ruleset) ||
    comparable(envelope.catalogue) !== comparable(expected.catalogue)
  ) {
    throw new Error(
      "The saved ruleset or catalogue does not match the committed opening.",
    );
  }
  validatePending(state, envelope.pendingSession, envelope.history);
  return { envelope, state };
}
