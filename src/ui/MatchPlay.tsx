import { useState } from "react";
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

type Option = Readonly<{ id: string; label: string }>;
export type DrawView = Readonly<{
  label: string;
  recipientName: string;
  entries: readonly (Option & { weight: number })[];
  candidate?: Option & { description?: string };
}>;
type ArmyView = Readonly<{
  paidAllowance?: number;
  finalCeiling?: number;
  actualValue?: number;
  remainingPaid?: number;
  reportDiscrepancy?: "below-deployed-award-value" | "above-paid-allowance";
  recruitment?: string;
  awards?: readonly (Option & { quantity: number })[];
}>;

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
  | { type: "opening-initiative"; method: "manual"; firstPlayerId: string }
  | { type: "opening-initiative"; method: "coin" | "dice" }
  | { type: "reveal-draw" }
  | {
      type: "confirm-draw" | "reroll-draw" | "exclude-and-reroll";
      candidateId: string;
    }
  | { type: "choose-faction"; factionId: string };

export type MatchPlayProps = Readonly<{
  match: {
    battlefield: string;
    players: readonly { id: string; name: string }[];
  };
  lifecycle: Lifecycle;
  activeDraw?: DrawView;
  drawBlocked?: string;
  factionChoice?: {
    chooserName: string;
    factions: readonly Option[];
    label?: string;
  };
  armies?: Readonly<Record<string, ArmyView>>;
  busy?: boolean;
  onAction: (action: MatchPlayAction) => void;
  onReturn: () => void;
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
  const { lifecycle, match, armies, busy, onReturn } = props;
  const round = currentRound(lifecycle);
  const [showHistory, setShowHistory] = useState(false);
  const playerName = (playerId: string) =>
    match.players.find(({ id }) => id === playerId)?.name ?? "Unknown player";
  const winner = matchWinner(lifecycle);
  const workflowKey = `${round?.number ?? 0}:${round?.phase ?? "opening"}:${round?.attempts.at(-1)?.number ?? 0}:${props.activeDraw?.candidate?.id ?? ""}`;

  return (
    <div className="match-play" aria-label="Active match">
      <div className="match-play__top">
        <button type="button" className="match-play__quiet" onClick={onReturn}>
          All matches
        </button>
        <p>Restricted development ruleset</p>
      </div>
      <div className="match-play__title">
        <div>
          <h2>{match.battlefield}</h2>
          <p>
            {winner
              ? "Match complete"
              : round
                ? `Round ${round.number}`
                : "Match setup"}
          </p>
        </div>
        <button
          type="button"
          className="match-play__quiet"
          aria-expanded={showHistory}
          onClick={() => setShowHistory((visible) => !visible)}
        >
          {showHistory ? "Back to match" : "Round history"}
        </button>
      </div>
      <div className="match-play__armies" aria-label="Armies and score">
        {lifecycle.ownership.map((army) => {
          const { losses, letters } = scoreFor(lifecycle, army.playerId);
          const values = armies?.[army.armyId];
          return (
            <article
              key={army.armyId}
              className={`match-play__army match-play__army--${army.color}`}
            >
              <p className="match-play__color">{titleForArmy(army.color)}</p>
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
                  Reported in TABS: {formatPoints.format(values.actualValue)}{" "}
                  PTS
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
      <div className="match-play__stage" key={workflowKey}>
        {showHistory ? (
          <section aria-label="Round history">
            <h3>Round history</h3>
            <RoundHistory rounds={lifecycle.rounds} playerName={playerName} />
          </section>
        ) : (
          <fieldset disabled={busy} className="match-play__controls">
            <legend className="match-play__sr-only">
              Current match action
            </legend>
            <CurrentWorkflow
              {...props}
              round={round}
              winner={winner}
              playerName={playerName}
            />
          </fieldset>
        )}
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
  if (!round) return <Opening players={match.players} onAction={onAction} />;
  const roundNumber = round.number;

  if (activeDraw)
    return (
      <Draw
        key={activeDraw.candidate?.id ?? activeDraw.label}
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
          <>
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
          </>
        )
      );
  }
}

function Opening({
  players,
  onAction,
}: WorkflowProps & { players: MatchPlayProps["match"]["players"] }) {
  const [method, setMethod] = useState<"manual" | "coin" | "dice">("manual");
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
                })
              }
            >
              {name} places first
            </button>
          ))
        ) : (
          <button
            type="button"
            onClick={() => onAction({ type: "opening-initiative", method })}
          >
            {method === "coin" ? "Flip coin" : "Roll dice"}
          </button>
        )}
      </div>
    </>
  );
}

function wheelFill(entries: DrawView["entries"], total: number) {
  if (total <= 0) return undefined;
  const colors = ["#476d96", "#65547d", "#ab5353", "#3d7569", "#936744"];
  let start = 0;
  const wedges = entries
    .filter(({ weight }) => weight > 0)
    .map(({ weight }, index) => {
      const end = start + (weight / total) * 100;
      const wedge = `${colors[index % colors.length]} ${start}% ${end}%`;
      start = end;
      return wedge;
    });
  return `conic-gradient(${wedges.join(",")})`;
}

type DrawDecision = "reroll-draw" | "exclude-and-reroll";

function Draw({ draw, onAction }: WorkflowProps & { draw: DrawView }) {
  const [pending, setPending] = useState<DrawDecision>();
  const total = draw.entries.reduce((sum, { weight }) => sum + weight, 0);
  const candidate = draw.candidate;
  const confirmation: Record<DrawDecision, string> = {
    "reroll-draw": "Reroll without committing this result",
    "exclude-and-reroll": "Exclude this result for this draw and reroll",
  };
  return (
    <div className="match-play__draw">
      <div
        className="match-play__wheel"
        aria-hidden="true"
        style={{ backgroundImage: wheelFill(draw.entries, total) }}
      />
      <div>
        <h3>{draw.label}</h3>
        <p>Draw for {draw.recipientName}</p>
        {candidate ? (
          <div className="match-play__candidate" aria-live="polite">
            <h4>{candidate.label}</h4>
            {candidate.description && <p>{candidate.description}</p>}
            {pending ? (
              <div className="match-play__actions">
                <button
                  type="button"
                  onClick={() =>
                    onAction({ type: pending, candidateId: candidate.id })
                  }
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
            onClick={() => onAction({ type: "reveal-draw" })}
          >
            Spin wheel
          </button>
        ) : (
          <p role="status">This wheel has no eligible entries to draw.</p>
        )}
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
    <>
      <h3>{titleForArmy(color)} placement</h3>
      {isDelegated ? (
        <p>
          {ownerName} chooses the units. {operatorName} places them in TABS.
        </p>
      ) : (
        <p>{ownerName} places units in TABS.</p>
      )}
      <p>Keep existing units and positions in place.</p>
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
        {values?.recruitment && (
          <div>
            <dt>Allowed purchases</dt>
            <dd>{values.recruitment}</dd>
          </div>
        )}
      </dl>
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
    </>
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
        <div className="match-play__actions">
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
