import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { PlayController } from "./application/play-controller";
import { SavedMatches } from "./application/saved-matches";
import { standardFactions } from "./domain/catalogue";
import { deriveArmyEconomy } from "./domain/economy";
import { currentRound, matchWinner } from "./domain/lifecycle";
import {
  nextDraw,
  pendingSupplement,
  physicsForBattle,
  type PlayState,
} from "./domain/play";
import { prepareDistribution, uniformInteger } from "./domain/selection";
import { MatchStore } from "./infrastructure/store";
import { AppShell, type LobbyView, type MatchView } from "./ui/AppShell";
import {
  MatchPlay,
  type AdvancedStepView,
  type MatchPlayAction,
  type MatchPlayProps,
} from "./ui/MatchPlay";
import "./style.css";

const randomInteger = uniformInteger(
  () => crypto.getRandomValues(new Uint32Array(1))[0],
);
type SavedView = Awaited<ReturnType<PlayController["load"]>>;

function matchView({
  state,
  session,
}: SavedView): Pick<
  MatchPlayProps,
  | "armies"
  | "activeDraw"
  | "drawBlocked"
  | "factionChoice"
  | "advanced"
  | "sequential"
> {
  const playerName = (id: string) =>
    state.players.find((player) => player.id === id)?.name ?? "Player";
  const draw = nextDraw(state);
  const candidate = session?.candidate;
  const wheelLabels = {
    warriors: "Warriors wheel",
    units: "Units wheel",
    losers: "Losers wheel",
    wacky: "Wacky wheel",
  } as const;
  const unitName = (id: string) =>
    state.opening?.ruleset.wheels.units.find((unit) => unit.id === id)?.label ??
    id;
  const factions = standardFactions.map((label) => ({ id: label, label }));
  const prepared =
    draw &&
    (candidate?.prepared ??
      prepareDistribution(draw.pool, {
        excludedEntryIds: [
          ...draw.obligation.excludedEntryIds,
          ...draw.context.excludedEntryIds,
          ...(session?.excludedEntryIds ?? []),
        ],
      }));
  const activeDraw =
    draw && (prepared?.status === "ready" || draw.obligation.waiverAllowed)
      ? {
          label: wheelLabels[draw.kind],
          obligationId: draw.obligation.id,
          canWaive: draw.obligation.waiverAllowed,
          context:
            draw.obligation.rule === "five-random-units"
              ? `Additional unit ${draw.obligation.committed.length + 1} of ${draw.obligation.drawCount}`
              : undefined,
          recipientName: playerName(draw.obligation.recipients[0].id),
          entries: (prepared?.status === "ready"
            ? prepared.distribution.entries
            : []
          ).map(({ entryId, weight }) => ({
            id: entryId,
            weight,
            label:
              draw.pool.entries.find((entry) => entry.id === entryId)?.label ??
              entryId,
          })),
          candidate: candidate
            ? {
                id: candidate.id,
                entryId: candidate.entryId,
                label:
                  draw.pool.entries.find(
                    (entry) => entry.id === candidate.entryId,
                  )?.label ?? candidate.entryId,
                description:
                  draw.kind === "units"
                    ? `${state.opening?.ruleset.units.find(({ id }) => id === candidate.entryId)?.cost ?? 0} PTS of free unit value for ${playerName(draw.obligation.recipients[0].id)}.`
                    : draw.kind === "warriors"
                      ? `Applies to ${playerName(draw.obligation.recipients[0].id)}’s recruitment.`
                      : undefined,
              }
            : undefined,
        }
      : undefined;
  const allocations = state.lifecycle.rounds.flatMap(
    (round) => round.allocations,
  );
  const armies = Object.fromEntries(
    state.lifecycle.ownership.map(({ armyId, playerId }) => {
      const {
        paidAllowance,
        finalCeiling,
        actualValue,
        remainingPaid,
        reportDiscrepancy,
      } = deriveArmyEconomy({
        armyId,
        allocations,
        bonuses: state.bonuses,
        awards: state.awards,
        actualValue: state.actualValues[armyId],
      });
      const permission = state.recruitment[playerId];
      const restrictions = permission?.predicates.map(
        (predicate) =>
          ({
            "at-least-250": "250 PTS or more",
            "at-most-250": "250 PTS or less",
            melee: "Melee only",
            ranged: "Ranged only",
          })[predicate],
      );
      return [
        armyId,
        {
          paidAllowance,
          finalCeiling,
          actualValue,
          remainingPaid,
          reportDiscrepancy,
          rebuilding: state.special.rebuildingArmyIds.includes(armyId),
          recruitment: permission
            ? restrictions?.length
              ? `Standard factions · ${restrictions.join(", ")}`
              : [
                  ...permission.baseFactions,
                  ...permission.additiveFactions,
                ].join(", ")
            : undefined,
          awards: state.awards.flatMap((award) =>
            award.status === "pending" && award.armyId === armyId
              ? [
                  {
                    id: award.id,
                    label: unitName(award.unitId),
                    quantity: award.quantity,
                  },
                ]
              : [],
          ),
        },
      ];
    }),
  );
  const round = currentRound(state.lifecycle);
  const boundary = state.special.boundaries[0];
  const rebuild = state.special.rebuilds[0];
  const tank = state.special.tankChoices.find(
    ({ status }) => status === "pending",
  );
  const supplement = pendingSupplement(state);
  const deletion = state.special.deletion;
  const target =
    round &&
    state.lifecycle.ownership.find(
      ({ playerId }) => playerId === round.priority[0],
    );
  const colorFor = (armyId: string) =>
    state.lifecycle.ownership.find((army) => army.armyId === armyId)?.color;
  let step: AdvancedStepView | undefined;
  if (boundary) step = { type: "boundary", id: boundary };
  else if (rebuild && colorFor(rebuild.armyId))
    step = {
      type: "pick-two",
      id: rebuild.id,
      chooserName: playerName(rebuild.playerId),
      army: colorFor(rebuild.armyId)!,
      factions,
    };
  else if (tank && colorFor(tank.armyId))
    step = {
      type: "tank-choice",
      id: tank.id,
      chooserName: playerName(tank.playerId),
      army: colorFor(tank.armyId)!,
      options: tank.options.map(({ id, quantity }) => ({
        id,
        label: `${quantity} × ${unitName(id)}`,
      })),
    };
  else if (supplement)
    step = {
      type: "supplement",
      id: supplement.awards[0].id,
      operatorPlayerId: supplement.operatorPlayerId,
      operatorName: playerName(supplement.operatorPlayerId),
      army: supplement.army.color,
      awards: supplement.awards.map(({ id, unitId, quantity }) => ({
        id,
        label: unitName(unitId),
        quantity,
      })),
    };
  else if (
    deletion &&
    target &&
    round?.phase === "intermission" &&
    state.special.settled
  )
    step = {
      type: "deletion",
      id: deletion.id,
      beneficiaryName: playerName(deletion.beneficiaryId),
      targetArmy: target.color,
      freeAwards: state.awards.flatMap((award) =>
        award.status === "deployed" && award.armyId === target.armyId
          ? [{ id: award.id, label: unitName(award.unitId) }]
          : [],
      ),
    };
  const physicsLabel = {
    big: "All Units Big",
    small: "All Units Small",
    flight: "All Units Fly",
    spin: "All Units Spin",
    "fast-missiles": "Fast Missile Weapons",
  };
  const deferredEffectLabel = {
    switch: "Switch Armies",
    delegation: "Place Each Other's Units",
    boundary: "Randomise the Line",
    secret: "Secret Always Available",
  };
  return {
    activeDraw,
    sequential: state.opening?.ruleset.roundSequence === "sequential",
    drawBlocked:
      !activeDraw && prepared?.status === "blocked"
        ? "There are no selectable outcomes for this draw. Your match has been saved at this step."
        : undefined,
    armies,
    factionChoice: state.choice && {
      chooserName: playerName(state.choice.chooserId),
      factions,
    },
    advanced: {
      enabled: state.opening?.ruleset.version === "events-v0.3-m4",
      available: true,
      step,
      scheduledNotes: state.effects.timed
        .filter(({ status }) => status === "scheduled")
        .map(({ id, kind, effectiveRound }) => ({
          id,
          label: `${deferredEffectLabel[kind]} is scheduled for Round ${effectiveRound}.`,
        })),
      readinessNotes: physicsForBattle(state).map(
        ({ kind }) =>
          `Set ${physicsLabel[kind]} in TABS before starting the battle.`,
      ),
    },
  };
}

const resumeKey = "tabs-horse:last-opened-match";

function rememberedMatch() {
  try {
    return window.localStorage.getItem(resumeKey);
  } catch {
    return null;
  }
}

function App() {
  const [controller, setController] = useState<PlayController>();
  const [backups, setBackups] = useState<SavedMatches>();
  const [backupFile, setBackupFile] = useState<File>();
  const [matches, setMatches] = useState<PlayState[]>([]);
  const [current, setCurrent] = useState<SavedView>();
  const [menu, setMenu] = useState<LobbyView>("home");
  const [matchScreen, setMatchScreen] = useState<MatchView>("match");
  const [lastOpened, setLastOpened] = useState(rememberedMatch);
  const [pendingDeletion, setPendingDeletion] = useState<SavedView>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unreadableCount, setUnreadableCount] = useState(0);
  const unfinished = matches.filter(({ lifecycle }) => !matchWinner(lifecycle));
  const resume =
    unfinished.find(({ id }) => id === lastOpened) ??
    (unfinished.length === 1 ? unfinished[0] : undefined);

  function activate(view: SavedView) {
    setCurrent(view);
    setMatchScreen("match");
    window.scrollTo(0, 0);
    setLastOpened(view.state.id);
    try {
      window.localStorage.setItem(resumeKey, view.state.id);
    } catch {
      // Resume is a shortcut. The match itself is already saved.
    }
  }

  function navigate(view: LobbyView) {
    setCurrent(undefined);
    setError("");
    setBackupFile(undefined);
    setPendingDeletion(undefined);
    setMenu(view);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    let active = true;
    let store: MatchStore | undefined;
    MatchStore.open()
      .then(async (connection) => {
        store = connection;
        if (!active) {
          connection.close();
          return;
        }
        const coordinator = new PlayController(connection, randomInteger);
        const list = await coordinator.list();
        if (active) {
          setController(coordinator);
          setBackups(new SavedMatches(connection, () => crypto.randomUUID()));
          setMatches(list.matches);
          setUnreadableCount(list.unreadableCount);
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Could not open saved matches. Check browser storage and try again.",
          );
      });
    return () => {
      active = false;
      store?.close();
    };
  }, []);

  async function saveNew(red: unknown, blue: unknown, battlefield: unknown) {
    if (!controller || busy) return;
    const redId = crypto.randomUUID();
    const blueId = crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const created = await controller.create({
        type: "create-match",
        id: crypto.randomUUID(),
        matchId: crypto.randomUUID(),
        expectedRevision: 0,
        players: [
          { id: redId, name: red },
          { id: blueId, name: blue },
        ],
        armies: [
          { id: crypto.randomUUID(), color: "red", playerId: redId },
          { id: crypto.randomUUID(), color: "blue", playerId: blueId },
        ],
        battlefield,
      });
      activate(created);
      setMatches((saved) => [...saved, created.state]);
    } catch {
      setError(
        "Match could not be saved. Check the names, battlefield, and browser storage, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void saveNew(data.get("red"), data.get("blue"), data.get("battlefield"));
  }

  async function act(action: MatchPlayAction) {
    if (!controller || !current || busy) return;
    setBusy(true);
    setError("");
    try {
      const updated = await controller.execute({
        id: crypto.randomUUID(),
        matchId: current.state.id,
        expectedRevision: current.state.revision,
        expectedSessionRevision: current.sessionRevision,
        action,
      });
      setCurrent(updated);
      setMatches((saved) =>
        saved.map((match) =>
          match.id === updated.state.id ? updated.state : match,
        ),
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The action could not be saved.",
      );
      try {
        setCurrent(await controller.load(current.state.id));
      } catch {
        /* Keep the last committed view visible. */
      }
    } finally {
      setBusy(false);
    }
  }

  async function open(id: string) {
    if (!controller || busy) return;
    setBusy(true);
    setError("");
    try {
      activate(await controller.load(id));
    } catch {
      setError(
        "This match could not be loaded. Its saved history may be invalid.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function askToDelete(id: string) {
    if (!controller || busy) return;
    setBusy(true);
    setError("");
    try {
      setPendingDeletion(await controller.load(id));
    } catch {
      setError("Could not read the saved match before deleting.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMatch() {
    if (!backups || !controller || !pendingDeletion || busy) return;
    const { state, sessionRevision } = pendingDeletion;
    setBusy(true);
    setError("");
    try {
      await backups.delete(state.id, state.revision, sessionRevision);
      setMatches((saved) => saved.filter((match) => match.id !== state.id));
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not delete this match.",
      );
    } finally {
      setPendingDeletion(undefined);
      setBusy(false);
    }
  }

  async function downloadMatch() {
    if (!backups || !current || busy) return;
    setBusy(true);
    setError("");
    try {
      const json = await backups.export(
        current.state.id,
        new Date().toISOString(),
      );
      const url = URL.createObjectURL(
        new Blob([json], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `tabs-horse-${current.state.id.slice(0, 8)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not export this match.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function importMatch(mode: "new" | "copy") {
    if (!backups || !controller || !backupFile || busy) return;
    setBusy(true);
    setError("");
    try {
      if (backupFile.size > 8_000_000)
        throw new Error("This match file is bigger than 8 MB.");
      const imported = await backups.import(await backupFile.text(), mode);
      setMatches((saved) => [...saved, imported]);
      setBackupFile(undefined);
      activate(await controller.load(imported.id));
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not import this match.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      lobby={menu}
      match={current ? matchScreen : undefined}
      busy={busy}
      onLobby={navigate}
      onMatch={(view) => {
        setMatchScreen(view);
        window.scrollTo(0, 0);
      }}
      onExport={() => void downloadMatch()}
    >
      {!current && menu === "home" && (
        <header className="masthead lobby-hero">
          <div className="masthead__terrain" aria-hidden="true">
            <i />
            <i />
            <i />
            <b className="masthead__flag masthead__flag--red" />
            <b className="masthead__flag masthead__flag--blue" />
          </div>
          <p className="lobby-hero__eyebrow">Match companion</p>
          <h1>TABS HORSE</h1>
          <p>Spin for the rules. Muster your army. Fight it out in TABS.</p>
          <div className="menu-actions">
            {resume && (
              <button
                type="button"
                disabled={!controller || busy}
                onClick={() => void open(resume.id)}
              >
                Continue match
              </button>
            )}
            <button
              type="button"
              className={resume ? "secondary" : undefined}
              disabled={busy}
              onClick={() => navigate("setup")}
            >
              New match
            </button>
          </div>
        </header>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {current ? (
        <MatchPlay
          key={current.state.id}
          match={current.state}
          lifecycle={current.state.lifecycle}
          {...matchView(current)}
          busy={busy}
          view={matchScreen}
          onAction={(action) => void act(action)}
          onRematch={() =>
            void saveNew(
              current.state.players[0].name,
              current.state.players[1].name,
              current.state.battlefield,
            )
          }
        />
      ) : menu === "home" ? (
        <div className="layout lobby-cards">
          {resume && (
            <section className="panel">
              <h2>{resume.battlefield}</h2>
              <p>
                {currentRound(resume.lifecycle)
                  ? `Round ${currentRound(resume.lifecycle)?.number}`
                  : "Match setup"}{" "}
                · {resume.players[0].name} / {resume.players[1].name}
              </p>
            </section>
          )}
          <section className="panel">
            <h2>How to play</h2>
            <p>
              Report who wins in TABS. Each loss adds one letter. The fifth loss
              ends the match.
            </p>
          </section>
        </div>
      ) : menu === "setup" ? (
        <section className="lobby-screen" aria-labelledby="setup-title">
          <h1 id="setup-title">Choose your armies</h1>
          <p>Start with two players and a battlefield.</p>
          <form onSubmit={create} className="setup-form">
            <section className="panel setup-team setup-team--red">
              <h2>Red army</h2>
              <label>
                Red player
                <input name="red" required maxLength={80} />
              </label>
            </section>
            <section className="panel setup-team setup-team--blue">
              <h2>Blue army</h2>
              <label>
                Blue player
                <input name="blue" required maxLength={80} />
              </label>
            </section>
            <section className="panel setup-battlefield">
              <h2>Battlefield</h2>
              <label>
                Battlefield
                <input name="battlefield" required maxLength={80} />
              </label>
              <button disabled={!controller || busy}>
                {busy ? "Saving…" : "Create match"}
              </button>
            </section>
          </form>
        </section>
      ) : (
        <section className="lobby-screen" aria-labelledby="saved-title">
          <h1 id="saved-title">Saved matches</h1>
          <div className="layout">
            <section className="panel">
              <h2>On this browser</h2>
              {unreadableCount > 0 && (
                <p role="status">Some saved matches could not be opened.</p>
              )}
              {matches.length === 0 ? (
                <p>No saved matches yet.</p>
              ) : (
                <ul className="saved-list">
                  {matches.map((match) => (
                    <li key={match.id}>
                      <div className="saved-row">
                        <button
                          className="saved-open"
                          disabled={busy || !!pendingDeletion}
                          onClick={() => void open(match.id)}
                        >
                          <strong>{match.battlefield}</strong>
                          <span> · </span>
                          <span>
                            {match.players[0].name} / {match.players[1].name}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="delete-link"
                          aria-label={`Delete ${match.battlefield}`}
                          disabled={busy || !!pendingDeletion}
                          onClick={() => void askToDelete(match.id)}
                        >
                          Delete
                        </button>
                      </div>
                      {pendingDeletion?.state.id === match.id && (
                        <section
                          className="delete-confirm"
                          aria-label={`Confirm deletion of ${match.battlefield}`}
                        >
                          <p>
                            Delete <strong>{match.battlefield}</strong> from
                            this browser? You’ll need an exported backup to
                            restore it.
                          </p>
                          <div className="menu-actions">
                            <button
                              type="button"
                              className="secondary"
                              disabled={busy}
                              onClick={() => setPendingDeletion(undefined)}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="danger"
                              disabled={busy}
                              onClick={() => void deleteMatch()}
                            >
                              Delete match
                            </button>
                          </div>
                        </section>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="panel">
              <h2>Match backups</h2>
              <details className="import-match">
                <summary>Restore from backup</summary>
                <label>
                  Import match file
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(event) =>
                      setBackupFile(event.currentTarget.files?.[0])
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={!backupFile || busy || !backups}
                  onClick={() => void importMatch("new")}
                >
                  Import match
                </button>{" "}
                <button
                  type="button"
                  className="secondary"
                  disabled={!backupFile || busy || !backups}
                  onClick={() => void importMatch("copy")}
                >
                  Import as copy
                </button>
              </details>
            </section>
          </div>
        </section>
      )}
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
