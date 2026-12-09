import { useEffect, useState, type CSSProperties } from "react";
import {
  currentRound,
  matchWinner,
  placementFor,
  scoreFor,
  type ArmyColor,
  type Lifecycle,
  type LifecycleAction,
  type Round,
} from "../domain/lifecycle";
import "./match-play.css";
import { WheelFace } from "./WheelFace";
import type { MatchView } from "./AppShell";

type Option = Readonly<{ id: string; label: string }>;
export type DrawView = Readonly<{
  label: string;
  recipientName: string;
  context?: string;
  obligationId?: string;
  canWaive?: boolean;
  entries: readonly (Option & { weight: number })[];
  candidate?: Option & { entryId: string; description?: string };
}>;
type ArmyView = Readonly<{
  paidAllowance?: number;
  finalCeiling?: number;
  actualValue?: number;
  remainingPaid?: number;
  reportDiscrepancy?: "below-deployed-award-value" | "above-paid-allowance";
  recruitment?: string;
  rebuilding?: boolean;
  awards?: readonly (Option & { quantity: number })[];
}>;

export type AdvancedStepView = Readonly<
  | { type: "boundary"; id: string }
  | {
      type: "supplement";
      id: string;
      operatorPlayerId: string;
      operatorName: string;
      army: ArmyColor;
      awards: readonly (Option & { quantity: number })[];
    }
  | {
      type: "deletion";
      id: string;
      beneficiaryName: string;
      targetArmy: ArmyColor;
      freeAwards: readonly Option[];
    }
  | {
      type: "tank-choice";
      id: string;
      chooserName: string;
      army: ArmyColor;
      options: readonly Option[];
    }
  | {
      type: "pick-two";
      id: string;
      chooserName: string;
      army: ArmyColor;
      factions: readonly Option[];
    }
>;

type DeletionResult =
  { type: "paid" } | { type: "free"; awardId: string } | { type: "waive" };

export type MatchPlayAction =
  | Extract<
      LifecycleAction,
      {
        type:
          | "confirm-placement"
          | "confirm-readiness"
          | "restart-battle"
          | "report-result"
          | "start-next-round";
      }
    >
  | {
      type: "opening-initiative";
      method: "manual";
      firstPlayerId: string;
      advanced?: boolean;
      supportsBugDlc?: boolean;
      roundSequence?: "sequential";
    }
  | {
      type: "opening-initiative";
      method: "coin" | "dice";
      advanced?: boolean;
      supportsBugDlc?: boolean;
      roundSequence?: "sequential";
    }
  | { type: "reveal-draw" }
  | { type: "confirm-supplement"; operatorPlayerId: string }
  | {
      type: "confirm-draw" | "reroll-draw" | "exclude-and-reroll";
      candidateId: string;
    }
  | { type: "choose-faction"; factionId: string }
  | { type: "ack-boundary"; id: string }
  | { type: "resolve-deletion"; id: string; result: DeletionResult }
  | { type: "choose-tank"; id: string; optionId: string }
  | {
      type: "choose-rebuild-factions";
      id: string;
      factionIds: [string, string];
    }
  | { type: "waive-comeback"; obligationId: string };

export type MatchPlayProps = Readonly<{
  match: {
    battlefield: string;
    players: readonly { id: string; name: string }[];
  };
  lifecycle: Lifecycle;
  activeDraw?: DrawView;
  sequential?: boolean;
  drawBlocked?: string;
  factionChoice?: {
    chooserName: string;
    factions: readonly Option[];
    label?: string;
  };
  armies?: Readonly<Record<string, ArmyView>>;
  advanced?: {
    available?: boolean;
    enabled?: boolean;
    step?: AdvancedStepView;
    scheduledNotes?: readonly Option[];
    readinessNotes?: readonly string[];
  };
  busy?: boolean;
  onAction: (action: MatchPlayAction) => void;
  view: MatchView;
  onRematch?: () => void;
}>;

const formatPoints = new Intl.NumberFormat("en-US");
const formatProbability = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
});
const titleForArmy = (color: ArmyColor) =>
  color === "red" ? "Red army" : "Blue army";

type WorkflowProps = Pick<MatchPlayProps, "busy" | "onAction">;

export function MatchPlay(props: MatchPlayProps) {
  const { lifecycle, match, armies, busy, view, sequential } = props;
  const round = currentRound(lifecycle);
  const playerName = (playerId: string) =>
    match.players.find(({ id }) => id === playerId)?.name ?? "Unknown player";
  const winner = matchWinner(lifecycle);
  const workflowKey = `${round?.number ?? 0}:${round?.phase ?? "opening"}:${round?.attempts.at(-1)?.number ?? 0}`;
  const phases = sequential
    ? ["First player", "Second player", "Battle", "Result"]
    : ["Draws", "Placement", "Battle", "Result"];
  const phaseIndex =
    round &&
    (
      {
        preparation: 0,
        "first-placement": sequential ? 0 : 1,
        intermission: 1,
        "second-placement": 1,
        readiness: 2,
        battle: 2,
        result: 3,
      } as const
    )[round.phase];

  return (
    <div className="match-play" data-view={view} aria-label="Active match">
      <div className="match-play__workspace">
        <div className="match-play__context">
          <span className="match-play__eyebrow">TABS HORSE</span>
          <p className="match-play__ruleset">
            {props.advanced?.enabled
              ? "Comeback and Wacky development ruleset"
              : "Restricted development ruleset"}
          </p>
        </div>
        <div className="match-play__round-line">
          <div className="match-play__location">
            <span>
              {winner
                ? "Match complete"
                : round
                  ? `Round ${round.number}`
                  : "Match setup"}
            </span>
            <span className="match-play__location-dot" aria-hidden="true">
              ·
            </span>
            <h2>{match.battlefield}</h2>
          </div>
          {round && !winner && view === "match" && (
            <ol className="match-play__phases" aria-label="Round progress">
              {phases.map((phase, index) => (
                <li
                  key={phase}
                  aria-current={phaseIndex === index ? "step" : undefined}
                  data-done={phaseIndex !== undefined && index < phaseIndex}
                >
                  {phase}
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="match-play__content">
          <div className="match-play__armies" aria-label="Armies and score">
            {lifecycle.ownership.map((army) => {
              const { losses, letters } = scoreFor(lifecycle, army.playerId);
              const values = armies?.[army.armyId];
              return (
                <article
                  key={army.armyId}
                  className={`match-play__army match-play__army--${army.color}`}
                >
                  <p className="match-play__color">
                    {titleForArmy(army.color)}
                  </p>
                  <h3>{playerName(army.playerId)}</h3>
                  <p
                    className="match-play__letters"
                    aria-label={`${losses} of 5 losses`}
                  >
                    {[..."HORSE"].map((letter, index) => (
                      <span
                        key={letter}
                        data-earned={index < losses}
                        aria-hidden="true"
                      >
                        {letters[index] ?? letter}
                      </span>
                    ))}
                  </p>
                  {values?.finalCeiling !== undefined && (
                    <p className="match-play__ceiling">
                      <strong>
                        {formatPoints.format(values.finalCeiling)} PTS
                      </strong>{" "}
                      ceiling
                    </p>
                  )}
                  {values?.actualValue !== undefined && (
                    <p>
                      Reported in TABS:{" "}
                      {formatPoints.format(values.actualValue)} PTS
                    </p>
                  )}
                  {values?.reportDiscrepancy && (
                    <p role="status">
                      {values.reportDiscrepancy === "above-paid-allowance"
                        ? "Reported purchases exceed the paid allowance."
                        : "Reported total is below the recorded free unit value."}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          {view !== "scoreboard" && (
            <div
              className="match-play__stage"
              data-workflow={
                view === "match" && props.activeDraw
                  ? "wheel"
                  : view === "match"
                    ? round?.phase
                    : undefined
              }
              key={workflowKey}
            >
              {view === "history" ? (
                <section aria-label="Round history">
                  <h3>Round history</h3>
                  <RoundHistory
                    rounds={lifecycle.rounds}
                    playerName={playerName}
                  />
                </section>
              ) : (
                <fieldset disabled={busy} className="match-play__controls">
                  <legend className="match-play__sr-only">
                    Current match action
                  </legend>
                  {!!props.advanced?.scheduledNotes?.length && (
                    <div role="status">
                      {props.advanced.scheduledNotes.map(({ id, label }) => (
                        <p key={id}>{label}</p>
                      ))}
                    </div>
                  )}
                  <CurrentWorkflow
                    {...props}
                    round={round}
                    winner={winner}
                    playerName={playerName}
                  />
                </fieldset>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CurrentWorkflow({
  match,
  round,
  lifecycle,
  winner,
  playerName,
  activeDraw,
  drawBlocked,
  factionChoice,
  armies,
  advanced,
  onAction,
  onRematch,
}: MatchPlayProps & {
  round: Round | undefined;
  winner: string | undefined;
  playerName: (id: string) => string;
}) {
  if (winner) {
    return (
      <>
        <h3>{playerName(winner)} wins</h3>
        <p>Match complete after {lifecycle.rounds.length} scored rounds.</p>
        {onRematch && (
          <button type="button" onClick={onRematch}>
            Rematch
          </button>
        )}
      </>
    );
  }
  if (!round)
    return (
      <Opening
        players={match.players}
        advancedAvailable={advanced?.available}
        onAction={onAction}
      />
    );
  const roundNumber = round.number;

  if (advanced?.step)
    return (
      <AdvancedStep
        key={advanced.step.id}
        step={advanced.step}
        onAction={onAction}
      />
    );

  if (activeDraw)
    return (
      <Draw
        key={activeDraw.obligationId ?? activeDraw.label}
        draw={activeDraw}
        onAction={onAction}
      />
    );
  if (factionChoice)
    return <FactionChoice choice={factionChoice} onAction={onAction} />;
  if (drawBlocked) return <p role="alert">{drawBlocked}</p>;

  switch (round.phase) {
    case "preparation":
    case "intermission":
      return <p role="status">Preparing the next step…</p>;
    case "first-placement":
    case "second-placement": {
      const position = round.phase === "first-placement" ? 0 : 1;
      const army = lifecycle.ownership.find(
        ({ playerId }) => playerId === round.priority[position],
      );
      if (!army)
        return <p role="alert">The placement order has no assigned army.</p>;
      const authority = placementFor(lifecycle, army.armyId);
      return (
        <Placement
          color={army.color}
          ownerName={playerName(authority.ownerPlayerId)}
          operatorName={playerName(authority.operatorPlayerId)}
          isDelegated={authority.ownerPlayerId !== authority.operatorPlayerId}
          values={armies?.[army.armyId]}
          confirm={(actualValue) =>
            onAction({
              type: "confirm-placement",
              roundNumber,
              armyId: army.armyId,
              operatorPlayerId: authority.operatorPlayerId,
              actualValue,
            })
          }
        />
      );
    }
    case "readiness":
      return (
        <>
          <h3>Ready for battle</h3>
          <p>
            Check both formations in TABS. Once both players are ready, start
            the battle in TABS.
          </p>
          {!!advanced?.readinessNotes?.length && (
            <ul
              className="match-play__instructions"
              aria-label="Battle settings in TABS"
            >
              {advanced.readinessNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => onAction({ type: "confirm-readiness", roundNumber })}
          >
            Both players ready
          </button>
        </>
      );
    case "battle": {
      const attempt = round.attempts.at(-1);
      if (!attempt)
        return <p role="alert">No battle attempt is available to report.</p>;
      return (
        <ReportBattle
          roundNumber={roundNumber}
          attempt={attempt}
          playerName={playerName}
          onAction={onAction}
        />
      );
    }
    case "result":
      return (
        round.result && (
          <div
            className={`match-play__round-result match-play__round-result--${round.result.winningColor}`}
          >
            <h3>
              {playerName(round.result.winnerId)} wins Round {roundNumber}
            </h3>
            <p>
              {playerName(round.result.winnerId)} places first next round.{" "}
              {playerName(round.result.loserId)} places second and receives the
              ordinary unit draw.
            </p>
            <button
              type="button"
              onClick={() =>
                onAction({ type: "start-next-round", roundNumber })
              }
            >
              Start Round {roundNumber + 1}
            </button>
          </div>
        )
      );
  }
}

function Opening({
  players,
  advancedAvailable,
  onAction,
}: WorkflowProps & {
  players: MatchPlayProps["match"]["players"];
  advancedAvailable?: boolean;
}) {
  const [method, setMethod] = useState<"manual" | "coin" | "dice">("manual");
  const [advanced, setAdvanced] = useState(false);
  const [supportsBugDlc, setSupportsBugDlc] = useState(false);
  const [sequential, setSequential] = useState(true);
  const advancedRules =
    advancedAvailable && advanced
      ? { advanced: true, ...(supportsBugDlc ? { supportsBugDlc: true } : {}) }
      : {};
  const ruleset = {
    ...advancedRules,
    roundSequence: sequential ? ("sequential" as const) : undefined,
  };
  const methods = [
    { id: "manual", label: "Manual choice" },
    { id: "coin", label: "Coin flip" },
    { id: "dice", label: "Dice roll" },
  ] as const;
  return (
    <>
      <h3>Who places first?</h3>
      <fieldset className="match-play__choices">
        <legend>Opening initiative</legend>
        {methods.map(({ id, label }) => (
          <label key={id}>
            <input
              type="radio"
              name="opening-method"
              value={id}
              checked={method === id}
              onChange={() => setMethod(id)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label className="match-play__select">
        Round order
        <select
          value={sequential ? "sequential" : "all-spins-before-placement"}
          onChange={(event) =>
            setSequential(event.currentTarget.value === "sequential")
          }
        >
          <option value="sequential">
            One player spins and places at a time
          </option>
          <option value="all-spins-before-placement">
            Both players spin before placement
          </option>
        </select>
      </label>
      {advancedAvailable && (
        <fieldset className="match-play__choices">
          <legend>Match rules</legend>
          <label>
            <input
              type="checkbox"
              checked={advanced}
              onChange={(event) => setAdvanced(event.currentTarget.checked)}
            />
            Enable comeback and Wacky events
          </label>
          {advanced && (
            <label>
              <input
                type="checkbox"
                checked={supportsBugDlc}
                onChange={(event) =>
                  setSupportsBugDlc(event.currentTarget.checked)
                }
              />
              TABS Bug DLC physics settings are available
            </label>
          )}
        </fieldset>
      )}
      <div className="match-play__actions">
        {method === "manual" ? (
          players.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                onAction({
                  type: "opening-initiative",
                  method: "manual",
                  firstPlayerId: id,
                  ...ruleset,
                })
              }
            >
              {name} places first
            </button>
          ))
        ) : (
          <button
            type="button"
            onClick={() =>
              onAction({ type: "opening-initiative", method, ...ruleset })
            }
          >
            {method === "coin" ? "Flip coin" : "Roll dice"}
          </button>
        )}
      </div>
    </>
  );
}

type DrawDecision = "reroll-draw" | "exclude-and-reroll";
const spinDuration = 2100;

function Draw({ draw, onAction }: WorkflowProps & { draw: DrawView }) {
  const [pending, setPending] = useState<DrawDecision>();
  const [confirmWaiver, setConfirmWaiver] = useState(false);
  const [spinRequest, setSpinRequest] = useState<{ previousId?: string }>();
  const [settledId, setSettledId] = useState<string>();
  const total = draw.entries.reduce((sum, { weight }) => sum + weight, 0);
  const candidate = draw.candidate;
  const spinningId =
    candidate &&
    spinRequest &&
    candidate.id !== spinRequest.previousId &&
    candidate.id !== settledId
      ? candidate.id
      : undefined;
  useEffect(() => {
    if (!spinningId) return;
    const fallback = window.setTimeout(
      () => setSettledId(spinningId),
      spinDuration + 150,
    );
    return () => window.clearTimeout(fallback);
  }, [spinningId]);
  function requestSpin() {
    setSpinRequest(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? undefined
        : { previousId: candidate?.id },
    );
  }
  const candidateIndex = draw.entries.findIndex(
    ({ id }) => id === candidate?.entryId,
  );
  const selected =
    candidateIndex >= 0 ? draw.entries[candidateIndex] : undefined;
  const offset = draw.entries
    .slice(0, Math.max(0, candidateIndex))
    .reduce((sum, { weight }) => sum + weight, 0);
  const stop =
    selected && total > 0
      ? (-2 * Math.PI * (offset + selected.weight / 2)) / total
      : 0;
  const wheelStyle = {
    "--wheel-stop": `${stop}rad`,
    "--spin-duration": `${spinDuration}ms`,
  } as CSSProperties;
  const confirmation: Record<DrawDecision, string> = {
    "reroll-draw": "Reroll without committing this result",
    "exclude-and-reroll": "Exclude this result for this draw and reroll",
  };
  return (
    <div className="match-play__draw">
      <div className="match-play__wheel-frame" aria-hidden="true">
        <div
          key={candidate?.id ?? "unspun"}
          className="match-play__wheel"
          data-spin={!!spinningId}
          style={wheelStyle}
          onAnimationEnd={(event) => {
            if (spinningId && event.animationName === "settle-wheel")
              setSettledId(spinningId);
          }}
        >
          <WheelFace
            entries={draw.entries}
            stop={stop}
            revealedId={spinningId ? undefined : candidate?.entryId}
          />
        </div>
      </div>
      <div>
        <h3>{draw.label}</h3>
        <p>Draw for {draw.recipientName}</p>
        {draw.context && <p>{draw.context}</p>}
        {spinningId ? (
          <div className="match-play__candidate" role="status">
            <p>Spinning…</p>
          </div>
        ) : candidate ? (
          <div className="match-play__candidate" aria-live="polite">
            <h4>{candidate.label}</h4>
            {candidate.description && <p>{candidate.description}</p>}
            {selected && (
              <p className="match-play__odds">
                {formatProbability.format(selected.weight / total)} chance in
                this draw
              </p>
            )}
            {pending ? (
              <div className="match-play__actions">
                <button
                  type="button"
                  onClick={() => {
                    requestSpin();
                    setPending(undefined);
                    onAction({ type: pending, candidateId: candidate.id });
                  }}
                >
                  {confirmation[pending]}
                </button>
                <button
                  type="button"
                  className="match-play__quiet"
                  onClick={() => setPending(undefined)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="match-play__actions">
                <button
                  type="button"
                  onClick={() =>
                    onAction({
                      type: "confirm-draw",
                      candidateId: candidate.id,
                    })
                  }
                >
                  Accept result
                </button>
                <button
                  type="button"
                  className="match-play__quiet"
                  onClick={() => setPending("reroll-draw")}
                >
                  Reroll
                </button>
                <button
                  type="button"
                  className="match-play__quiet"
                  onClick={() => setPending("exclude-and-reroll")}
                >
                  Exclude and reroll
                </button>
              </div>
            )}
          </div>
        ) : total > 0 ? (
          <button
            type="button"
            onClick={() => {
              requestSpin();
              onAction({ type: "reveal-draw" });
            }}
          >
            Spin wheel
          </button>
        ) : (
          <p role="status">This wheel has no eligible entries to draw.</p>
        )}
        {draw.canWaive &&
          draw.obligationId &&
          !spinningId &&
          !pending &&
          (confirmWaiver ? (
            <div className="match-play__confirmation">
              <p>
                Waiving this comeback uses the qualifying loss pair. The
                ordinary loss award still applies.
              </p>
              <div className="match-play__actions">
                <button
                  type="button"
                  onClick={() =>
                    onAction({
                      type: "waive-comeback",
                      obligationId: draw.obligationId!,
                    })
                  }
                >
                  Confirm comeback waiver
                </button>
                <button
                  type="button"
                  className="match-play__quiet"
                  onClick={() => setConfirmWaiver(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="match-play__quiet"
              onClick={() => setConfirmWaiver(true)}
            >
              Waive comeback
            </button>
          ))}
        {draw.entries.length > 0 && (
          <details className="match-play__entries">
            <summary>Wheel entries and odds</summary>
            <ul>
              {draw.entries.map(({ id, label, weight }) => (
                <li key={id}>
                  <span>{label}</span>
                  <span>
                    Weight {formatPoints.format(weight)} ·{" "}
                    {formatProbability.format(total ? weight / total : 0)}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}

function FactionChoice({
  choice,
  onAction,
}: WorkflowProps & { choice: NonNullable<MatchPlayProps["factionChoice"]> }) {
  const [factionId, setFactionId] = useState("");
  return (
    <>
      <h3>{choice.label ?? "Choose a faction"}</h3>
      <p>{choice.chooserName} chooses a faction for this placement.</p>
      <label className="match-play__select">
        Faction
        <select
          value={factionId}
          onChange={(event) => setFactionId(event.currentTarget.value)}
        >
          <option value="">Select a faction</option>
          {choice.factions.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={!choice.factions.some(({ id }) => id === factionId)}
        onClick={() => onAction({ type: "choose-faction", factionId })}
      >
        Confirm faction
      </button>
    </>
  );
}

function AdvancedStep({
  step,
  onAction,
}: WorkflowProps & { step: AdvancedStepView }) {
  switch (step.type) {
    case "boundary":
      return (
        <>
          <h3>Rotate the deployment line</h3>
          <p>
            Rotate the existing straight line in TABS and release the rotation
            control at an arbitrary moment.
          </p>
          <p>
            Leave every deployed unit where it is, including any that end up on
            the other side.
          </p>
          <button
            type="button"
            onClick={() => onAction({ type: "ack-boundary", id: step.id })}
          >
            Confirm line rotated
          </button>
        </>
      );
    case "supplement":
      return (
        <>
          <h3>Place the additional awards</h3>
          <p>
            {step.operatorName} adds these awards to the{" "}
            {titleForArmy(step.army).toLowerCase()} in TABS. Leave the existing
            formation in place.
          </p>
          <ul>
            {step.awards.map(({ id, label, quantity }) => (
              <li key={id}>
                {quantity} � {label}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() =>
              onAction({
                type: "confirm-supplement",
                operatorPlayerId: step.operatorPlayerId,
              })
            }
          >
            Confirm additional awards placed
          </button>
        </>
      );
    case "deletion":
      return <EnemyDeletion step={step} onAction={onAction} />;
    case "tank-choice":
      return <TankChoice step={step} onAction={onAction} />;
    case "pick-two":
      return <RebuildChoice step={step} onAction={onAction} />;
  }
}

function EnemyDeletion({
  step,
  onAction,
}: WorkflowProps & { step: Extract<AdvancedStepView, { type: "deletion" }> }) {
  const [kind, setKind] = useState<DeletionResult["type"]>();
  const [awardId, setAwardId] = useState("");
  const validAward = step.freeAwards.some(({ id }) => id === awardId);
  const result: DeletionResult | undefined =
    kind === "paid" || kind === "waive"
      ? { type: kind }
      : kind === "free" && validAward
        ? { type: kind, awardId }
        : undefined;
  return (
    <>
      <h3>Delete one enemy unit</h3>
      <p>
        {step.beneficiaryName} chooses one legal unit from the{" "}
        {titleForArmy(step.targetArmy).toLowerCase()} to remove in TABS. That
        army cannot replace the removed unit before battle.
      </p>
      <fieldset className="match-play__choices">
        <legend>Record the deletion</legend>
        <label>
          <input
            type="radio"
            name="deletion-kind"
            checked={kind === "paid"}
            onChange={() => setKind("paid")}
          />
          Purchased unit
        </label>
        {step.freeAwards.length > 0 && (
          <label>
            <input
              type="radio"
              name="deletion-kind"
              checked={kind === "free"}
              onChange={() => setKind("free")}
            />
            Free award
          </label>
        )}
        <label>
          <input
            type="radio"
            name="deletion-kind"
            checked={kind === "waive"}
            onChange={() => setKind("waive")}
          />
          No legal target
        </label>
      </fieldset>
      {kind === "free" && (
        <label className="match-play__select">
          Free award removed in TABS
          <select
            value={awardId}
            onChange={(event) => setAwardId(event.currentTarget.value)}
          >
            <option value="">Select the award</option>
            {step.freeAwards.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === "waive" && (
        <p>Waiving the deletion leaves the deployment as it is.</p>
      )}
      <button
        type="button"
        disabled={!result}
        onClick={() =>
          result && onAction({ type: "resolve-deletion", id: step.id, result })
        }
      >
        {kind === "waive" ? "Confirm deletion waiver" : "Confirm unit removed"}
      </button>
    </>
  );
}

function TankChoice({
  step,
  onAction,
}: WorkflowProps & {
  step: Extract<AdvancedStepView, { type: "tank-choice" }>;
}) {
  const [optionId, setOptionId] = useState("");
  return (
    <>
      <h3>Choose free tanks for the {titleForArmy(step.army).toLowerCase()}</h3>
      <p>
        {step.chooserName} chooses this army’s award. The other army chooses
        separately.
      </p>
      <fieldset className="match-play__choices">
        <legend>Tank composition</legend>
        {step.options.map(({ id, label }) => (
          <label key={id}>
            <input
              type="radio"
              name="tank-composition"
              checked={optionId === id}
              onChange={() => setOptionId(id)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        disabled={!step.options.some(({ id }) => id === optionId)}
        onClick={() => onAction({ type: "choose-tank", id: step.id, optionId })}
      >
        Confirm tank award
      </button>
    </>
  );
}

function RebuildChoice({
  step,
  onAction,
}: WorkflowProps & { step: Extract<AdvancedStepView, { type: "pick-two" }> }) {
  const [firstFaction, setFirstFaction] = useState("");
  const [secondFaction, setSecondFaction] = useState("");
  const allowed = (faction: string) =>
    step.factions.some(({ id }) => id === faction);
  const valid =
    allowed(firstFaction) &&
    allowed(secondFaction) &&
    firstFaction !== secondFaction;
  return (
    <>
      <h3>
        Choose two factions for the {titleForArmy(step.army).toLowerCase()}
      </h3>
      <p>
        {step.chooserName} chooses two different standard factions for the
        rebuild.
      </p>
      {(
        [
          ["First faction", firstFaction, secondFaction, setFirstFaction],
          ["Second faction", secondFaction, firstFaction, setSecondFaction],
        ] as const
      ).map(([name, value, otherFaction, setValue]) => (
        <label key={name} className="match-play__select">
          {name}
          <select
            value={value}
            onChange={(event) => setValue(event.currentTarget.value)}
          >
            <option value="">Select a faction</option>
            {step.factions.map(({ id, label }) => (
              <option key={id} value={id} disabled={id === otherFaction}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <button
        type="button"
        disabled={!valid}
        onClick={() =>
          onAction({
            type: "choose-rebuild-factions",
            id: step.id,
            factionIds: [firstFaction, secondFaction],
          })
        }
      >
        Confirm rebuild factions
      </button>
    </>
  );
}

function Placement({
  color,
  ownerName,
  operatorName,
  isDelegated,
  values,
  confirm,
}: {
  color: ArmyColor;
  ownerName: string;
  operatorName: string;
  isDelegated: boolean;
  values?: ArmyView;
  confirm: (actualValue?: number) => void;
}) {
  return (
    <div className={`match-play__placement match-play__placement--${color}`}>
      <div className="match-play__briefing">
        <h3>{titleForArmy(color)} placement</h3>
        {isDelegated ? (
          <p>
            {ownerName} chooses the units. {operatorName} places them in TABS.
          </p>
        ) : (
          <p>{ownerName} places units in TABS.</p>
        )}
        {values?.rebuilding ? (
          <p>
            Clear previous purchased units and previous free awards from this
            army, then rebuild using the selected factions. Deploy this round’s
            required free awards.
          </p>
        ) : (
          <p>Keep existing units and positions in place.</p>
        )}
        <dl className="match-play__allowance">
          {values?.paidAllowance !== undefined && (
            <div>
              <dt>Paid allowance</dt>
              <dd>{formatPoints.format(values.paidAllowance)} PTS</dd>
            </div>
          )}
          {values?.finalCeiling !== undefined && (
            <div>
              <dt>Final ceiling</dt>
              <dd>{formatPoints.format(values.finalCeiling)} PTS</dd>
            </div>
          )}
        </dl>
      </div>
      <div className="match-play__deployment">
        {values?.recruitment && (
          <div className="match-play__recruitment">
            <h4>Allowed purchases</h4>
            <p>{values.recruitment}</p>
          </div>
        )}
        {values?.awards && values.awards.length > 0 && (
          <div className="match-play__awards">
            <h4>Required free units</h4>
            <ul>
              {values.awards.map(({ id, label, quantity }) => (
                <li key={id}>
                  {quantity} × {label}
                </li>
              ))}
            </ul>
          </div>
        )}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("actualValue");
            confirm(
              typeof value === "string" && value !== ""
                ? Number(value)
                : undefined,
            );
          }}
        >
          <label>
            Actual TABS total (optional)
            <input
              type="number"
              name="actualValue"
              min={0}
              max={Number.MAX_SAFE_INTEGER}
              step={1}
            />
          </label>
          <button type="submit">Confirm {color} placement</button>
        </form>
      </div>
    </div>
  );
}

function ReportBattle({
  roundNumber,
  attempt,
  playerName,
  onAction,
}: WorkflowProps & {
  roundNumber: number;
  attempt: Round["attempts"][number];
  playerName: (id: string) => string;
}) {
  const [pending, setPending] = useState<ArmyColor | "restart">();
  const target = { roundNumber, attemptNumber: attempt.number };
  const selected = attempt.ownership.find(({ color }) => color === pending);
  return (
    <>
      <h3>Report the battle result</h3>
      <p>Attempt {attempt.number} · Use the winning army shown in TABS.</p>
      {pending ? (
        <div className="match-play__actions">
          {pending === "restart" ? (
            <button
              type="button"
              onClick={() => onAction({ type: "restart-battle", ...target })}
            >
              Confirm restart
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                onAction({
                  type: "report-result",
                  ...target,
                  winningColor: pending,
                })
              }
            >
              Confirm {selected ? playerName(selected.playerId) : pending} as
              winner
            </button>
          )}
          <button
            type="button"
            className="match-play__quiet"
            onClick={() => setPending(undefined)}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="match-play__report-options">
          {attempt.ownership.map(({ armyId, color, playerId }) => (
            <button
              key={armyId}
              type="button"
              className={`match-play__result--${color}`}
              onClick={() => setPending(color)}
            >
              {titleForArmy(color)} wins · {playerName(playerId)}
            </button>
          ))}
          <button
            type="button"
            className="match-play__quiet"
            onClick={() => setPending("restart")}
          >
            Restart inconclusive battle
          </button>
        </div>
      )}
    </>
  );
}

function RoundHistory({
  rounds,
  playerName,
}: {
  rounds: readonly Round[];
  playerName: (id: string) => string;
}) {
  const finished = rounds.flatMap(({ number, result }) =>
    result ? [{ number, ...result }] : [],
  );
  return finished.length ? (
    <ol className="match-play__history">
      {finished.map(
        ({ number, winningColor, winnerId, loserId, attemptNumber }) => (
          <li key={number}>
            <strong>Round {number}</strong>
            <span>
              {playerName(winnerId)} ({titleForArmy(winningColor)}) defeated{" "}
              {playerName(loserId)}
            </span>
            <small>Attempt {attemptNumber}</small>
          </li>
        ),
      )}
    </ol>
  ) : (
    <p>No scored rounds yet.</p>
  );
}
