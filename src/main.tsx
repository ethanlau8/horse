import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { PlayController } from "./application/play-controller";
import { standardFactions } from "./domain/catalogue";
import { deriveArmyEconomy } from "./domain/economy";
import { nextDraw, type PlayState } from "./domain/play";
import { prepareDistribution, uniformInteger } from "./domain/selection";
import { MatchStore } from "./infrastructure/store";
import {
  MatchPlay,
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
  "armies" | "activeDraw" | "drawBlocked" | "factionChoice"
> {
  const playerName = (id: string) =>
    state.players.find((player) => player.id === id)?.name ?? "Player";
  const draw = nextDraw(state);
  const candidate = session?.candidate;
  const prepared =
    draw &&
    (candidate?.prepared ??
      prepareDistribution(draw.pool, {
        excludedEntryIds: [
          ...draw.obligation.excludedEntryIds,
          ...(session?.excludedEntryIds ?? []),
        ],
      }));
  const activeDraw =
    draw && prepared?.status === "ready"
      ? {
          label:
            draw.pool.id === state.pools.warriors.id
              ? "Warriors wheel"
              : "Units wheel",
          recipientName: playerName(draw.obligation.recipients[0].id),
          entries: prepared.distribution.entries.map(({ entryId, weight }) => ({
            id: entryId,
            weight,
            label:
              draw.pool.entries.find((entry) => entry.id === entryId)?.label ??
              entryId,
          })),
          candidate: candidate
            ? {
                id: candidate.id,
                label:
                  draw.pool.entries.find(
                    (entry) => entry.id === candidate.entryId,
                  )?.label ?? candidate.entryId,
                description:
                  draw.pool.id === state.pools.units.id
                    ? `${state.opening?.ruleset.units.find(({ id }) => id === candidate.entryId)?.cost ?? 0} PTS of free unit value for ${playerName(draw.obligation.recipients[0].id)}.`
                    : `Sets the recruitment rule for ${playerName(draw.obligation.recipients[0].id)}.`,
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
        bonuses: [],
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
                    label:
                      state.opening?.ruleset.wheels.units.find(
                        ({ id }) => id === award.unitId,
                      )?.label ?? award.unitId,
                    quantity: award.quantity,
                  },
                ]
              : [],
          ),
        },
      ];
    }),
  );
  return {
    activeDraw,
    drawBlocked:
      prepared?.status === "blocked"
        ? "There are no selectable outcomes for this draw. Your match has been saved at this step."
        : undefined,
    armies,
    factionChoice: state.choice && {
      chooserName: playerName(state.choice.chooserId),
      factions: standardFactions.map((label) => ({ id: label, label })),
    },
  };
}

function App() {
  const [controller, setController] = useState<PlayController>();
  const [matches, setMatches] = useState<PlayState[]>([]);
  const [current, setCurrent] = useState<SavedView>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unreadableCount, setUnreadableCount] = useState(0);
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
      setCurrent(created);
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
    setError("");
    try {
      setCurrent(await controller.load(id));
    } catch {
      setError(
        "This match could not be loaded. Its saved history may be invalid.",
      );
    }
  }

  return (
    <main>
      <header>
        <h1>TABS HORSE</h1>
      </header>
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
          onAction={(action) => void act(action)}
          onReturn={() => {
            if (!busy) setCurrent(undefined);
          }}
          onRematch={() =>
            void saveNew(
              current.state.players[0].name,
              current.state.players[1].name,
              current.state.battlefield,
            )
          }
        />
      ) : (
        <div className="layout">
          <section className="panel">
            <h2>New match</h2>
            <form onSubmit={create}>
              <label>
                Red player
                <input name="red" required maxLength={80} />
              </label>
              <label>
                Blue player
                <input name="blue" required maxLength={80} />
              </label>
              <label>
                Battlefield
                <input name="battlefield" required maxLength={80} />
              </label>
              <button disabled={!controller || busy}>
                {busy ? "Saving…" : "Create match"}
              </button>
            </form>
          </section>
          <section className="panel">
            <h2>Saved matches</h2>
            {unreadableCount > 0 && (
              <p role="status">Some saved matches could not be opened.</p>
            )}
            {matches.length === 0 ? (
              <p>No saved matches yet.</p>
            ) : (
              <ul>
                {matches.map((match) => (
                  <li key={match.id}>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => void open(match.id)}
                    >
                      {match.battlefield} · {match.players[0].name} /{" "}
                      {match.players[1].name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
