import type { ArmyAssignment } from "./awards";
import type { PermanentBonus } from "./economy";

export const PERMANENT_BONUS_POINTS = [1500, 2000, 2500] as const;
export type PermanentBonusSelection = Readonly<{
  id: string;
  playerId: string;
  points: number;
}>;
export type AppliedPermanentBonus = PermanentBonus &
  Readonly<{ playerId: string }>;

export function applyPermanentBonus(
  bonuses: readonly AppliedPermanentBonus[],
  selection: PermanentBonusSelection,
  assignments: readonly ArmyAssignment[],
): readonly AppliedPermanentBonus[] {
  if (
    !selection.id.trim() ||
    !selection.playerId.trim() ||
    !PERMANENT_BONUS_POINTS.some((points) => points === selection.points)
  ) {
    throw new Error(
      "A permanent bonus requires a selection, a player and an approved points value",
    );
  }
  const existing = bonuses.find((bonus) => bonus.id === selection.id);
  if (existing) {
    if (
      existing.playerId === selection.playerId &&
      existing.points === selection.points
    )
      return bonuses;
    throw new Error("Conflicting permanent bonus selection");
  }
  const targets = assignments.filter(
    ({ playerId }) => playerId === selection.playerId,
  );
  if (targets.length !== 1 || !targets[0].armyId.trim()) {
    throw new Error(
      "The bonus beneficiary must control one army before the bonus is applied",
    );
  }
  return [...bonuses, { ...selection, armyId: targets[0].armyId }];
}

export const PHYSICS_MODIFIERS = [
  "big",
  "small",
  "flight",
  "spin",
  "fast-missiles",
] as const;
export type PhysicsModifier = (typeof PHYSICS_MODIFIERS)[number];

type PhysicsSelection = Readonly<{
  id: string;
  kind: PhysicsModifier;
  supported: readonly PhysicsModifier[];
  duration?: number;
}>;

export type PhysicsEffect = Readonly<
  {
    id: string;
    kind: PhysicsModifier;
    configuredDuration: number;
    remainingBattles: number;
  } & (
    | { status: "active" | "expired" }
    | { status: "refreshed" | "replaced"; supersededBy: string }
  )
>;

export type DeferredEffectKind =
  "switch" | "delegation" | "boundary" | "secret";

export type TimedEffect = Readonly<{
  id: string;
  kind: DeferredEffectKind;
  selectedRound: number;
  effectiveRound: number;
  status: "scheduled" | "activated" | "unexecuted";
}>;

export type MatchEffects = Readonly<{
  physics: readonly PhysicsEffect[];
  timed: readonly TimedEffect[];
  lastScoredRound: number;
  complete: boolean;
}>;

export function initialEffects(): MatchEffects {
  return { physics: [], timed: [], lastScoredRound: 0, complete: false };
}

function requireNewEffect(state: MatchEffects, id: string): void {
  if (state.complete) throw new Error("The match is complete");
  if (
    !id.trim() ||
    state.physics.some((effect) => effect.id === id) ||
    state.timed.some((effect) => effect.id === id)
  ) {
    throw new Error("An effect requires an unused selection identity");
  }
}

function requirePlayableRound(state: MatchEffects, roundNumber: number): void {
  if (
    !Number.isSafeInteger(roundNumber) ||
    roundNumber <= state.lastScoredRound
  ) {
    throw new Error("Effects require an unscored playable round");
  }
}

export function hasSecretAccess(state: MatchEffects): boolean {
  return (
    !state.complete &&
    state.timed.some(
      ({ kind, status }) => kind === "secret" && status === "activated",
    )
  );
}

export function canSelectSecretAccess(state: MatchEffects): boolean {
  return (
    !state.complete &&
    !state.timed.some(
      ({ kind, status }) =>
        kind === "secret" && (status === "scheduled" || status === "activated"),
    )
  );
}

type TimedSelection = Readonly<{ id: string; roundNumber: number }>;

function addTimedEffect(
  state: MatchEffects,
  { id, roundNumber }: TimedSelection,
  kind: DeferredEffectKind,
  deferred: boolean,
): MatchEffects {
  requireNewEffect(state, id);
  requirePlayableRound(state, roundNumber);
  const effectiveRound = deferred ? roundNumber + 1 : roundNumber;
  if (!Number.isSafeInteger(effectiveRound))
    throw new Error("Invalid effective round");

  return {
    ...state,
    timed: [
      ...state.timed,
      {
        id,
        kind,
        selectedRound: roundNumber,
        effectiveRound,
        status: deferred ? "scheduled" : "activated",
      },
    ],
  };
}

export function selectSecretAccess(
  state: MatchEffects,
  selection: TimedSelection &
    Readonly<{ afterFirstSequentialPlacement: boolean }>,
): MatchEffects {
  if (!canSelectSecretAccess(state)) {
    throw new Error(
      "Secret access cannot be selected again while active or scheduled",
    );
  }
  return addTimedEffect(
    state,
    selection,
    "secret",
    selection.afterFirstSequentialPlacement,
  );
}

export function scheduleNextRoundEffect(
  state: MatchEffects,
  selection: TimedSelection &
    Readonly<{ kind: Exclude<DeferredEffectKind, "secret"> }>,
): MatchEffects {
  return addTimedEffect(state, selection, selection.kind, true);
}

/** Call at round start, before new selections. Apply returned directives as part of the same commit. */
export function openEffectsRound(
  state: MatchEffects,
  roundNumber: number,
): {
  state: MatchEffects;
  activated: readonly TimedEffect[];
} {
  if (state.complete) return { state, activated: [] };
  requirePlayableRound(state, roundNumber);
  const activated: TimedEffect[] = [];
  const timed = state.timed.map((effect): TimedEffect => {
    if (effect.status !== "scheduled" || effect.effectiveRound > roundNumber)
      return effect;
    if (effect.effectiveRound < roundNumber)
      throw new Error("A scheduled effect was skipped at its effective round");
    const active = { ...effect, status: "activated" } as const;
    activated.push(active);
    return active;
  });

  return { state: activated.length ? { ...state, timed } : state, activated };
}

function isSizeModifier(kind: PhysicsModifier): boolean {
  return kind === "big" || kind === "small";
}

export function activatePhysics(
  state: MatchEffects,
  selection: PhysicsSelection,
): MatchEffects {
  const { id, kind, supported, duration = 1 } = selection;
  requireNewEffect(state, id);
  if (!PHYSICS_MODIFIERS.includes(kind) || !supported.includes(kind)) {
    throw new Error(
      "This physics effect is unavailable for the current platform",
    );
  }
  if (!Number.isSafeInteger(duration) || duration < 1) {
    throw new Error("Physics duration must count at least one scored battle");
  }

  const physics = state.physics.map((effect): PhysicsEffect => {
    if (effect.status !== "active") return effect;
    if (effect.kind === kind)
      return { ...effect, status: "refreshed", supersededBy: id };
    if (isSizeModifier(effect.kind) && isSizeModifier(kind)) {
      return { ...effect, status: "replaced", supersededBy: id };
    }
    return effect;
  });
  physics.push({
    id,
    kind,
    configuredDuration: duration,
    remainingBattles: duration,
    status: "active",
  });
  return { ...state, physics };
}

export function activePhysics(state: MatchEffects): readonly PhysicsEffect[] {
  return state.complete
    ? []
    : state.physics.filter(({ status }) => status === "active");
}

/** Only a committed decisive result invokes this operation. Restarts leave effect history untouched. */
export function scoreEffectsRound(
  state: MatchEffects,
  roundNumber: number,
  matchComplete: boolean,
): MatchEffects {
  if (
    roundNumber === state.lastScoredRound &&
    roundNumber > 0 &&
    matchComplete === state.complete
  )
    return state;
  if (state.complete) throw new Error("The match is complete");
  requirePlayableRound(state, roundNumber);

  return {
    ...state,
    physics: state.physics.map((effect) => {
      if (effect.status !== "active") return effect;
      const remainingBattles = effect.remainingBattles - 1;
      return {
        ...effect,
        remainingBattles,
        status: remainingBattles === 0 ? "expired" : "active",
      };
    }),
    timed: matchComplete
      ? state.timed.map((effect) =>
          effect.status === "scheduled"
            ? { ...effect, status: "unexecuted" }
            : effect,
        )
      : state.timed,
    lastScoredRound: roundNumber,
    complete: matchComplete,
  };
}
