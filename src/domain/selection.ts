import { z } from "zod";

export const baseWheelWeight = 100;
export const wheelKindSchema = z.enum([
  "warriors",
  "units",
  "losers",
  "wacky",
  "leaders",
]);
export type WheelKind = z.infer<typeof wheelKindSchema>;

const identity = z.string().min(1);
const weight = z.int().nonnegative();
const restorationWeight = z.enum(["base", "accumulated"]);

export const wheelEntrySchema = z.strictObject({
  id: identity,
  label: z.string().min(1),
  baseWeight: weight,
  currentWeight: weight,
  enabled: z.boolean(),
  removed: z.boolean(),
  removalPolicy: z.enum(["consume", "retain"]),
});
export type WheelEntry = z.infer<typeof wheelEntrySchema>;

export const wheelPoolSchema = z
  .strictObject({
    id: identity,
    entries: z.array(wheelEntrySchema),
  })
  .refine(
    ({ entries }) =>
      new Set(entries.map(({ id }) => id)).size === entries.length,
    "Pool must not contain duplicate entry IDs",
  );
export type WheelPool = z.infer<typeof wheelPoolSchema>;

export type SelectionContext = {
  /** Omit to allow every entry that is otherwise selectable. */
  eligibleEntryIds?: readonly string[];
  excludedEntryIds?: readonly string[];
  restorationWeight?: z.infer<typeof restorationWeight>;
  restoreOnExhaustion?: boolean;
};

export const distributionSchema = z
  .strictObject({
    poolId: identity,
    entries: z
      .array(z.strictObject({ entryId: identity, weight: z.int().positive() }))
      .min(1),
    totalWeight: z.int().positive(),
  })
  .refine(({ entries, totalWeight }) => {
    const sum = entries.reduce((total, entry) => total + entry.weight, 0);
    const unique = new Set(entries.map(({ entryId }) => entryId));
    return (
      Number.isSafeInteger(sum) &&
      sum === totalWeight &&
      unique.size === entries.length
    );
  }, "Invalid frozen distribution");
export type Distribution = z.infer<typeof distributionSchema>;

export const preparedDistributionSchema = z.strictObject({
  status: z.literal("ready"),
  distribution: distributionSchema,
  restoredEntryIds: z.array(identity),
  restorationWeight,
});
export type PreparedDistribution = z.infer<typeof preparedDistributionSchema>;
export type DistributionResult =
  | PreparedDistribution
  | {
      status: "blocked";
      reason: "no-eligible-entries" | "no-positive-weight" | "weight-overflow";
    };

function restore(
  entry: WheelEntry,
  mode: PreparedDistribution["restorationWeight"],
): WheelEntry {
  return {
    ...entry,
    removed: false,
    currentWeight: mode === "base" ? entry.baseWeight : entry.currentWeight,
  };
}

export function prepareDistribution(
  pool: WheelPool,
  context: SelectionContext = {},
): DistributionResult {
  const { restorationWeight = "base", restoreOnExhaustion = true } = context;
  const eligibleIds =
    context.eligibleEntryIds && new Set(context.eligibleEntryIds);
  const excludedIds = new Set(context.excludedEntryIds);
  const eligible = pool.entries.filter(
    ({ id, enabled }) =>
      enabled && (!eligibleIds || eligibleIds.has(id)) && !excludedIds.has(id),
  );
  if (eligible.length === 0)
    return { status: "blocked", reason: "no-eligible-entries" };

  let available = eligible.filter(
    ({ removed, currentWeight }) => !removed && currentWeight > 0,
  );
  let restoredEntryIds: string[] = [];
  if (available.length === 0 && restoreOnExhaustion) {
    const consumed = eligible.filter(({ removed }) => removed);
    restoredEntryIds = consumed.map(({ id }) => id);
    available = consumed
      .map((entry) => restore(entry, restorationWeight))
      .filter(({ currentWeight }) => currentWeight > 0);
  }
  if (available.length === 0)
    return { status: "blocked", reason: "no-positive-weight" };

  const entries = available.map(({ id, currentWeight }) => ({
    entryId: id,
    weight: currentWeight,
  }));
  const totalWeight = entries.reduce((total, entry) => total + entry.weight, 0);
  if (!Number.isSafeInteger(totalWeight))
    return { status: "blocked", reason: "weight-overflow" };
  return {
    status: "ready",
    distribution: { poolId: pool.id, entries, totalWeight },
    restoredEntryIds,
    restorationWeight,
  };
}

export type RandomInteger = (exclusiveUpperBound: number) => number;

const uint32Range = 2 ** 32;
const uint53Range = 2 ** 53;

/** Adapt a uniform 32-bit source to the full safe integer range without modulo bias. */
export function uniformInteger(randomUint32: () => number): RandomInteger {
  function readUint32() {
    const value = randomUint32();
    if (!Number.isInteger(value) || value < 0 || value >= uint32Range) {
      throw new RangeError(
        "Random source must return an unsigned 32-bit integer",
      );
    }
    return value;
  }
  return (limit) => {
    if (!Number.isSafeInteger(limit) || limit <= 0) {
      throw new RangeError(
        "Random integer limit must be a positive safe integer",
      );
    }
    const range = limit <= uint32Range ? uint32Range : uint53Range;
    const acceptedRange = range - (range % limit);
    for (;;) {
      const value =
        range === uint32Range
          ? readUint32()
          : (readUint32() >>> 11) * uint32Range + readUint32();
      if (value < acceptedRange) return value % limit;
    }
  };
}

export function drawCandidate(
  distribution: Distribution,
  randomInteger: RandomInteger,
): string {
  const { entries, totalWeight } = distributionSchema.parse(distribution);
  let index = randomInteger(totalWeight);
  if (!Number.isSafeInteger(index) || index < 0 || index >= totalWeight) {
    throw new RangeError(
      "Random source returned an integer outside the distribution",
    );
  }
  for (const entry of entries) {
    if (index < entry.weight) return entry.entryId;
    index -= entry.weight;
  }
  throw new Error("Invalid frozen distribution");
}

export function applySelection(
  pool: WheelPool,
  prepared: PreparedDistribution,
  entryId: string,
): WheelPool {
  const { distribution, restoredEntryIds, restorationWeight } =
    preparedDistributionSchema.parse(prepared);
  if (
    pool.id !== distribution.poolId ||
    !distribution.entries.some((e) => e.entryId === entryId)
  ) {
    throw new Error(
      "Selected entry is not part of this pool's frozen distribution",
    );
  }
  const restoredIds = new Set(restoredEntryIds);
  const byId = new Map(pool.entries.map((entry) => [entry.id, entry]));
  for (const id of restoredIds) {
    const entry = byId.get(id);
    if (!entry?.removed || !entry.enabled)
      throw new Error("Frozen restoration no longer matches this pool");
    byId.set(id, restore(entry, restorationWeight));
  }
  for (const { entryId: id, weight } of distribution.entries) {
    const entry = byId.get(id);
    if (!entry?.enabled || entry.removed || entry.currentWeight !== weight) {
      throw new Error("Frozen distribution no longer matches this pool");
    }
  }
  return {
    id: pool.id,
    entries: pool.entries.map((original) => {
      const entry = byId.get(original.id)!;
      return entry.id === entryId && entry.removalPolicy === "consume"
        ? { ...entry, removed: true }
        : entry;
    }),
  };
}

export function restoreWheelEntry(
  pool: WheelPool,
  entryId: string,
  mode: PreparedDistribution["restorationWeight"] = "base",
): WheelPool {
  const entry = pool.entries.find(({ id }) => id === entryId);
  if (!entry || !entry.removed)
    throw new Error("Only a consumed entry in this pool can be restored");
  return {
    id: pool.id,
    entries: pool.entries.map((candidate) =>
      candidate.id === entryId ? restore(entry, mode) : candidate,
    ),
  };
}
