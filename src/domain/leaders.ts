import {
  assignAward,
  generateAward,
  removeAwardUnits,
  waiveAward,
  type ArmyAssignment,
  type Award,
  type AwardSource,
} from "./awards";
import { findUnit, type Catalogue } from "./catalogue";

export type LeaderSelectionMethod = "units" | "leaders" | "manual";

export function startingLeaderRequirement(
  config: Readonly<{
    startingLeaders: boolean;
    openingInitiative: "manual" | "coin" | "dice" | "king-duel";
    victory: "defeat-army" | "protect-king";
    selectionMethod?: LeaderSelectionMethod;
  }>,
) {
  const purposes = [
    ...(config.startingLeaders ? (["starting-leaders"] as const) : []),
    ...(config.openingInitiative === "king-duel"
      ? (["opening-duel"] as const)
      : []),
    ...(config.victory === "protect-king" ? (["king-mode"] as const) : []),
  ];
  return purposes.length > 0
    ? { count: 1 as const, method: config.selectionMethod ?? "units", purposes }
    : undefined;
}

type Designation = Award &
  Readonly<{
    status: "pending" | "deployed";
    role: "designated-leader";
  }>;

function isDesignation(award: Award): award is Designation {
  return (
    award.role === "designated-leader" &&
    (award.status === "pending" || award.status === "deployed")
  );
}

function armyLeader(
  awards: readonly Award[],
  armyId: string,
): Designation | undefined {
  const leaders = awards
    .filter(isDesignation)
    .filter((award) => award.armyId === armyId);
  if (leaders.length > 1)
    throw new Error("An army cannot have more than one designated leader");
  return leaders[0];
}

function pairAssignments(
  assignments: readonly ArmyAssignment[],
): [ArmyAssignment, ArmyAssignment] {
  if (
    assignments.length !== 2 ||
    new Set(assignments.map(({ armyId }) => armyId)).size !== 2 ||
    new Set(assignments.map(({ playerId }) => playerId)).size !== 2
  ) {
    throw new Error("Shared leaders require two separately owned armies");
  }
  if (
    assignments.some(
      ({ armyId, playerId }) => !armyId.trim() || !playerId.trim(),
    )
  ) {
    throw new Error("Shared leaders require army and player identities");
  }
  return [assignments[0], assignments[1]];
}

export function kingTargets(
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
): readonly [Designation, Designation] | undefined {
  const [red, blue] = pairAssignments(assignments);
  const first = armyLeader(awards, red.armyId);
  const second = armyLeader(awards, blue.armyId);
  return first && second && first.unitId === second.unitId
    ? [first, second]
    : undefined;
}

export function pairedLeadersReady(
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
): boolean {
  return (
    kingTargets(awards, assignments)?.every(
      ({ status }) => status === "deployed",
    ) ?? false
  );
}

type LeaderReference = Readonly<{
  unitId: string;
  unitCost: number;
  catalogueVersion: string;
}>;

type LeaderSelectionSource =
  | Readonly<{ id: string; method: "manual" }>
  | Readonly<{ id: string; method: "units" | "leaders"; poolScope: "match" }>;

export type SharedLeaderSelection = LeaderReference & LeaderSelectionSource;

/** Capture the price before recording a selection. Replay uses the captured reference. */
export function captureSharedLeaderSelection(
  source: LeaderSelectionSource,
  unitId: string,
  catalogue: Catalogue,
  unavailableUnitIds: readonly string[] = [],
): SharedLeaderSelection {
  const unit = findUnit(unitId, catalogue);
  if (
    !unit ||
    unavailableUnitIds.includes(unitId) ||
    (source.method === "units" && !unit.unitsWheel) ||
    (source.method === "leaders" && !unit.leadersWheel)
  ) {
    throw new Error("The unit is unavailable for this leader selection");
  }
  const selection = {
    ...source,
    unitId: unit.id,
    unitCost: unit.cost,
    catalogueVersion: catalogue.version,
  };
  verifySelection(selection);
  return selection;
}

export type LeaderChanges = Readonly<{
  awards: readonly Award[];
  removeAwardIds: readonly string[];
  deployAwardIds: readonly string[];
}>;

function establishPair(
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
  reference: LeaderReference,
  source: AwardSource,
): LeaderChanges {
  const plans = pairAssignments(assignments).map(({ armyId }) => ({
    armyId,
    current: armyLeader(awards, armyId),
  }));
  const replaced = new Set(
    plans.flatMap(({ current }) =>
      current && current.unitId !== reference.unitId ? [current.id] : [],
    ),
  );
  const removeAwardIds: string[] = [];
  const next = awards.map((award) => {
    if (!replaced.has(award.id)) return award;
    if (award.status === "deployed") {
      removeAwardIds.push(award.id);
      return removeAwardUnits(award, 1);
    }
    return waiveAward(award);
  });
  const deployAwardIds: string[] = [];
  for (const { armyId, current } of plans) {
    if (current?.unitId === reference.unitId) {
      if (current.status === "pending") deployAwardIds.push(current.id);
      continue;
    }
    const id = `${source.id}:leader:${armyId}`;
    if (next.some((award) => award.id === id))
      throw new Error("This leader award already exists in history");
    const generated = generateAward({
      id,
      source,
      beneficiary: { type: "army", id: armyId },
      unit: { id: reference.unitId, cost: reference.unitCost },
      catalogueVersion: reference.catalogueVersion,
      quantity: 1,
      role: "designated-leader",
    });
    next.push(assignAward(generated, assignments, next));
    deployAwardIds.push(id);
  }
  return { awards: next, removeAwardIds, deployAwardIds };
}

function verifySelection(selection: SharedLeaderSelection): void {
  if (
    !selection.id.trim() ||
    (selection.method !== "manual" && selection.poolScope !== "match")
  ) {
    throw new Error(
      "Leader selection requires one committed match-level draw or manual choice",
    );
  }
  if (
    !selection.unitId.trim() ||
    !selection.catalogueVersion.trim() ||
    !Number.isSafeInteger(selection.unitCost) ||
    selection.unitCost < 0
  ) {
    throw new Error(
      "Leader selection requires a recorded unit identity, version, and points value",
    );
  }
}

export function applySharedLeaderSelection(
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
  selection: SharedLeaderSelection,
  purpose: "setup" | "randomise",
): LeaderChanges {
  verifySelection(selection);
  if (purpose === "randomise" && selection.method !== "leaders") {
    throw new Error("Randomise the Leader requires a shared Leaders draw");
  }
  return establishPair(awards, assignments, selection, {
    type: selection.method === "manual" ? "manual" : "selection",
    id: selection.id,
  });
}

export type KingMode =
  | Readonly<{ status: "inactive" }>
  | Readonly<{ status: "scheduled" | "active"; sourceId: string }>;

export function activateSetupKingMode(
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
  sourceId: string,
): KingMode {
  if (!sourceId.trim() || !kingTargets(awards, assignments)) {
    throw new Error("Protect the King requires two matching designated awards");
  }
  return { status: "active", sourceId };
}

export function canSelectDupe(mode: KingMode): boolean {
  return mode.status === "inactive";
}

type DupeResult = LeaderChanges &
  Readonly<{ mode: KingMode; needsSharedUnitsDraw: boolean }>;

export function beginDupe(
  mode: KingMode,
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
  sourceId: string,
): DupeResult {
  if (!canSelectDupe(mode) || !sourceId.trim())
    throw new Error(
      "King Mode is already active or scheduled, or has no source",
    );
  const leaders = pairAssignments(assignments).flatMap(
    ({ armyId }) => armyLeader(awards, armyId) ?? [],
  );
  if (leaders.length === 0) {
    return {
      mode: { status: "scheduled", sourceId },
      awards,
      needsSharedUnitsDraw: true,
      removeAwardIds: [],
      deployAwardIds: [],
    };
  }
  if (leaders.length === 2 && leaders[0].unitId !== leaders[1].unitId) {
    throw new Error("Resolve unmatched designations before enabling King Mode");
  }
  return {
    ...establishPair(awards, assignments, leaders[0], {
      type: "duplication",
      id: sourceId,
    }),
    mode: { status: "active", sourceId },
    needsSharedUnitsDraw: false,
  };
}

export function completeDupeSharedDraw(
  mode: KingMode,
  awards: readonly Award[],
  assignments: readonly ArmyAssignment[],
  sourceId: string,
  selection: SharedLeaderSelection,
): DupeResult {
  verifySelection(selection);
  if (
    mode.status !== "scheduled" ||
    mode.sourceId !== sourceId ||
    selection.method !== "units"
  ) {
    throw new Error(
      "Only the pending King Mode obligation can resolve with a shared Units draw",
    );
  }
  if (
    pairAssignments(assignments).some(({ armyId }) =>
      armyLeader(awards, armyId),
    )
  ) {
    throw new Error(
      "The designated awards changed while the shared Units draw was pending",
    );
  }
  return {
    ...establishPair(awards, assignments, selection, {
      type: "selection",
      id: selection.id,
    }),
    mode: { status: "active", sourceId },
    needsSharedUnitsDraw: false,
  };
}

export function deleteFreeAwardUnit(
  awards: readonly Award[],
  target: Readonly<{ awardId: string; armyId: string }>,
  mode: KingMode,
): readonly Award[] {
  const award = awards.find(({ id }) => id === target.awardId);
  if (award?.status !== "deployed" || award.armyId !== target.armyId)
    throw new Error("There is no deployed award for that target");
  if (award.role === "designated-leader" && mode.status === "active")
    throw new Error(
      "King Mode protects the designated target from enemy deletion",
    );
  return awards.map((item) =>
    item.id === award.id ? removeAwardUnits(item, 1) : item,
  );
}

export function reconstructAwardAssets(
  awards: readonly Award[],
  input: Readonly<{
    armyId: string;
    mode: KingMode;
    currentAwardIds: readonly string[];
    finalSelectedLeaderUnitId?: string;
  }>,
): Readonly<{ awards: readonly Award[]; retainOrRedeployLeaderId?: string }> {
  const current = new Set(input.currentAwardIds);
  const leader = armyLeader(awards, input.armyId);
  const preserveLeader =
    leader &&
    (input.mode.status === "active" ||
      leader.unitId === input.finalSelectedLeaderUnitId);
  const reconstructed = awards.map((award) => {
    if (
      (award.status !== "pending" && award.status !== "deployed") ||
      award.armyId !== input.armyId
    )
      return award;
    if (current.has(award.id) || (preserveLeader && leader.id === award.id))
      return award;
    return award.status === "deployed"
      ? removeAwardUnits(award, award.retainedQuantity)
      : waiveAward(award);
  });
  return {
    awards: reconstructed,
    retainOrRedeployLeaderId:
      preserveLeader && leader.status === "deployed" ? leader.id : undefined,
  };
}
