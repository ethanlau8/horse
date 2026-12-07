import { currentRound, matchWinner, type Lifecycle } from "./lifecycle";
import {
  comebackPair,
  openObligation,
  supersedeObligation,
  type Obligation,
  type ObligationSpec,
} from "./obligations";
import type { WheelKind } from "./selection";

type RoundPool = Extract<WheelKind, "warriors" | "units" | "losers" | "wacky">;
type ResolvePool = (kind: RoundPool, playerId: string) => string;
type RoundDraws = {
  obligations: readonly Obligation[];
  qualifyingLosses?: readonly [number, number];
};

function playerDraw(
  id: string,
  rule: string,
  poolId: string,
  playerId: string,
  properties: Partial<
    Pick<
      ObligationSpec,
      "drawCount" | "relationship" | "waiverAllowed" | "dependencies"
    >
  > = {},
) {
  return openObligation({
    id,
    rule,
    poolId,
    recipients: [{ kind: "player", id: playerId }],
    drawCount: 1,
    relationship: { kind: "independent" },
    waiverAllowed: false,
    dependencies: [],
    ...properties,
  });
}

export function roundDraws(
  lifecycle: Lifecycle,
  pool: ResolvePool,
  usedLossRounds: ReadonlySet<number>,
  comebackEnabled: boolean,
): RoundDraws {
  const current = currentRound(lifecycle);
  if (!current || matchWinner(lifecycle)) return { obligations: [] };
  const [first, second] = current.priority;
  const results = lifecycle.rounds.flatMap(({ number, result }) =>
    result ? [{ ...result, roundNumber: number }] : [],
  );
  const qualifyingLosses = comebackEnabled
    ? comebackPair(second, results, usedLossRounds)
    : undefined;
  const prefix = `round:${current.number}`;
  const obligations = [
    playerDraw(
      `${prefix}:warriors:${first}`,
      "ordinary-recruitment",
      pool("warriors", first),
      first,
    ),
  ];
  if (qualifyingLosses)
    obligations.push(
      playerDraw(
        `${prefix}:losers:${second}`,
        "comeback",
        pool("losers", second),
        second,
        { waiverAllowed: true },
      ),
    );
  obligations.push(
    playerDraw(
      `${prefix}:warriors:${second}`,
      "ordinary-recruitment",
      pool("warriors", second),
      second,
    ),
  );
  if (current.number > 1)
    obligations.push(
      playerDraw(
        `${prefix}:units:${second}`,
        "ordinary-loss",
        pool("units", second),
        second,
      ),
    );
  return { obligations, qualifyingLosses };
}

function insertAfter(
  obligations: readonly Obligation[],
  parentId: string,
  additions: readonly Obligation[],
): readonly Obligation[] {
  const index = obligations.findIndex(({ id }) => id === parentId);
  if (index < 0 || obligations[index].status !== "resolved")
    throw new Error("The invoking selection must already be committed.");
  if (
    additions.some((addition) =>
      obligations.some(({ id }) => id === addition.id),
    )
  )
    throw new Error("Follow-up draw already exists.");
  return [
    ...obligations.slice(0, index + 1),
    ...additions,
    ...obligations.slice(index + 1),
  ];
}

function playerRecipient(obligation: Obligation) {
  if (
    obligation.recipients.length !== 1 ||
    obligation.recipients[0].kind !== "player"
  )
    throw new Error("This selection requires one player beneficiary.");
  return obligation.recipients[0].id;
}

export function addExtraUnitDraws(
  obligations: readonly Obligation[],
  parent: Obligation,
  pool: ResolvePool,
) {
  if (parent.rule !== "comeback")
    throw new Error(
      "Only a committed comeback can grant the five extra draws.",
    );
  const recipient = playerRecipient(parent);
  return insertAfter(obligations, parent.id, [
    playerDraw(
      `${parent.id}:extra-units`,
      "five-random-units",
      pool("units", recipient),
      recipient,
      {
        drawCount: 5,
        relationship: { kind: "nested", parentId: parent.id },
        dependencies: [parent.id],
      },
    ),
  ]);
}

export function addWackyReferral(
  obligations: readonly Obligation[],
  parent: Obligation,
  pool: ResolvePool,
) {
  if (parent.rule !== "ordinary-recruitment")
    throw new Error(
      "Only the ordinary Warriors draw can invoke this referral.",
    );
  const recipient = playerRecipient(parent);
  const wacky = playerDraw(
    `${parent.id}:wacky`,
    "warriors-referral",
    pool("wacky", recipient),
    recipient,
    {
      relationship: { kind: "nested", parentId: parent.id },
      dependencies: [parent.id],
    },
  );
  const followup = playerDraw(
    `${parent.id}:follow-up`,
    "wacky-follow-up",
    pool("warriors", recipient),
    recipient,
    {
      relationship: { kind: "supplemental", parentId: wacky.id },
      dependencies: [wacky.id],
    },
  );
  return insertAfter(obligations, parent.id, [
    wacky,
    { ...followup, excludedEntryIds: ["wacky-referral"] },
  ]);
}

export function replaceWarriorsForReconstruction(
  obligations: readonly Obligation[],
  parent: Obligation,
) {
  if (parent.rule !== "comeback" || parent.status !== "resolved")
    throw new Error("Reconstruction requires a committed comeback selection.");
  const recipient = playerRecipient(parent);
  const warriors = obligations.find(
    (member) =>
      member.rule === "ordinary-recruitment" &&
      member.recipients[0]?.id === recipient,
  );
  if (!warriors)
    throw new Error("No Warriors requirement is available to replace.");
  // The replacement is a two-faction choice rather than another spin, so it is
  // recorded by the round coordinator. It only supersedes the Warriors draw.
  const replacement: Obligation = {
    ...warriors,
    id: `${parent.id}:pick-two`,
    relationship: { kind: "replacement", parentId: warriors.id },
  };
  return obligations.map((member) =>
    member.id === warriors.id
      ? supersedeObligation(member, replacement)
      : member,
  );
}
