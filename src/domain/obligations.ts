export type Recipient =
  { kind: "player"; id: string } | { kind: "army"; id: string };

export type Relationship =
  | { kind: "independent" }
  | {
      kind: "nested" | "supplemental" | "replacement" | "conditional";
      parentId: string;
    };

export type ObligationSpec = {
  id: string;
  rule: string;
  poolId: string;
  recipients: readonly Recipient[];
  drawCount: number;
  relationship: Relationship;
  dependencies: readonly string[];
  waiverAllowed: boolean;
};

export type CommittedSelection = { candidateId: string; entryId: string };

export function comebackPair(
  playerId: string,
  results: readonly {
    roundNumber: number;
    winnerId: string;
    loserId: string;
  }[],
  usedLossRounds: ReadonlySet<number>,
): readonly [number, number] | undefined {
  const latest = results.at(-1);
  const previous = results.at(-2);
  if (
    !latest ||
    !previous ||
    latest.loserId !== playerId ||
    previous.loserId !== playerId ||
    usedLossRounds.has(latest.roundNumber) ||
    usedLossRounds.has(previous.roundNumber)
  )
    return undefined;
  return [previous.roundNumber, latest.roundNumber];
}
export type Obligation = ObligationSpec & {
  status:
    | "pending"
    | "in-progress"
    | "resolved"
    | "waived"
    | "superseded"
    | "blocked";
  committed: readonly CommittedSelection[];
  excludedEntryIds: readonly string[];
};

export function openObligation(spec: ObligationSpec): Obligation {
  if (!Number.isSafeInteger(spec.drawCount) || spec.drawCount < 1)
    throw new Error("An obligation needs at least one draw.");
  if (
    spec.dependencies.includes(spec.id) ||
    (spec.relationship.kind !== "independent" &&
      spec.relationship.parentId === spec.id)
  )
    throw new Error("An obligation cannot depend on itself.");
  if (
    spec.recipients.some(
      ({ id, kind }, index) =>
        spec.recipients.findIndex(
          (recipient) => recipient.id === id && recipient.kind === kind,
        ) !== index,
    )
  )
    throw new Error("A recipient may occur only once in an obligation.");
  return { ...spec, status: "pending", committed: [], excludedEntryIds: [] };
}

export function canDraw(
  obligation: Obligation,
  all: readonly Obligation[],
  matchComplete: boolean,
): boolean {
  return (
    !matchComplete &&
    (obligation.status === "pending" || obligation.status === "in-progress") &&
    obligation.dependencies.every((id) =>
      all.some(
        (dependency) =>
          dependency.id === id &&
          (dependency.status === "resolved" || dependency.status === "waived"),
      ),
    )
  );
}

export function commitSelection(
  obligation: Obligation,
  selection: CommittedSelection,
): Obligation {
  if (
    obligation.committed.some(
      ({ candidateId }) => candidateId === selection.candidateId,
    )
  )
    throw new Error("Candidate already committed.");
  assertOpen(obligation);
  if (obligation.excludedEntryIds.includes(selection.entryId))
    throw new Error("Candidate is excluded from this obligation.");
  const committed = [...obligation.committed, selection];
  return committed.length === obligation.drawCount
    ? { ...obligation, committed, status: "resolved", excludedEntryIds: [] }
    : { ...obligation, committed, status: "in-progress" };
}

export function excludeCandidate(
  obligation: Obligation,
  entryId: string,
): Obligation {
  assertOpen(obligation);
  return obligation.excludedEntryIds.includes(entryId)
    ? obligation
    : {
        ...obligation,
        excludedEntryIds: [...obligation.excludedEntryIds, entryId],
      };
}

export function blockObligation(obligation: Obligation): Obligation {
  assertOpen(obligation);
  return { ...obligation, status: "blocked" };
}

export function retryObligation(obligation: Obligation): Obligation {
  if (obligation.status !== "blocked")
    throw new Error("Only a blocked obligation can be retried.");
  return {
    ...obligation,
    status: obligation.committed.length ? "in-progress" : "pending",
  };
}

export function waiveObligation(obligation: Obligation): Obligation {
  assertOpen(obligation, true);
  if (!obligation.waiverAllowed)
    throw new Error("This obligation cannot be waived.");
  return { ...obligation, status: "waived", excludedEntryIds: [] };
}

export function supersedeObligation(
  obligation: Obligation,
  replacement: Obligation,
): Obligation {
  assertOpen(obligation, true);
  if (
    replacement.relationship.kind !== "replacement" ||
    replacement.relationship.parentId !== obligation.id ||
    obligation.committed.length
  )
    throw new Error("The replacement cannot supersede this obligation.");
  return { ...obligation, status: "superseded", excludedEntryIds: [] };
}

function assertOpen(obligation: Obligation, includeBlocked = false) {
  if (
    obligation.status !== "pending" &&
    obligation.status !== "in-progress" &&
    !(includeBlocked && obligation.status === "blocked")
  )
    throw new Error("Obligation is not open.");
}
