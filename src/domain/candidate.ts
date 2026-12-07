import { z } from "zod";
import { commitSelection, type Obligation } from "./obligations";
import {
  applySelection,
  drawCandidate,
  prepareDistribution,
  preparedDistributionSchema,
  type RandomInteger,
  type SelectionContext,
  type WheelPool,
} from "./selection";

export const candidateSchema = z.strictObject({
  id: z.string().min(1),
  obligationId: z.string().min(1),
  entryId: z.string().min(1),
  prepared: preparedDistributionSchema,
});
export type Candidate = z.infer<typeof candidateSchema>;

export const selectionSessionSchema = z
  .strictObject({
    obligationId: z.string().min(1),
    candidate: candidateSchema.nullable(),
    excludedEntryIds: z.array(z.string().min(1)),
  })
  .nullable();
export type SelectionSession = z.infer<typeof selectionSessionSchema>;

export function revealCandidate({
  id,
  obligation,
  pool,
  session,
  random,
  context,
}: {
  id: string;
  obligation: Obligation;
  pool: WheelPool;
  session: SelectionSession;
  random: RandomInteger;
  context?: SelectionContext;
}): NonNullable<SelectionSession> {
  if (session?.candidate || (session && session.obligationId !== obligation.id))
    throw new Error(
      "Resolve the pending selection before revealing another candidate.",
    );
  if (pool.id !== obligation.poolId)
    throw new Error("The pool does not match this obligation.");
  const excludedEntryIds = session?.excludedEntryIds ?? [];
  const prepared = prepareDistribution(pool, {
    ...context,
    excludedEntryIds: [
      ...(context?.excludedEntryIds ?? []),
      ...obligation.excludedEntryIds,
      ...excludedEntryIds,
    ],
  });
  if (prepared.status === "blocked")
    throw new Error(`This draw is blocked: ${prepared.reason}.`);
  const candidate = candidateSchema.parse({
    id,
    obligationId: obligation.id,
    entryId: drawCandidate(prepared.distribution, random),
    prepared,
  });
  return { obligationId: obligation.id, candidate, excludedEntryIds };
}

export function discardCandidate(
  session: SelectionSession,
  candidateId: string,
  exclude: boolean,
): NonNullable<SelectionSession> {
  if (!session?.candidate || session.candidate.id !== candidateId)
    throw new Error("This candidate is no longer pending.");
  return {
    ...session,
    candidate: null,
    excludedEntryIds: exclude
      ? [...new Set([...session.excludedEntryIds, session.candidate.entryId])]
      : session.excludedEntryIds,
  };
}

export function applyCandidate(
  obligation: Obligation,
  pool: WheelPool,
  candidate: Candidate,
) {
  if (candidate.obligationId !== obligation.id || obligation.poolId !== pool.id)
    throw new Error("Candidate belongs to another obligation or pool.");
  return {
    obligation: commitSelection(obligation, {
      candidateId: candidate.id,
      entryId: candidate.entryId,
    }),
    pool: applySelection(pool, candidate.prepared, candidate.entryId),
  };
}
