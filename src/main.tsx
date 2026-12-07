import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Controller } from "./application/controller";
import type { MatchState } from "./domain/match";
import { MatchStore } from "./infrastructure/store";
import "./style.css";

function App() {
  const [controller, setController] = useState<Controller>();
  const [matches, setMatches] = useState<MatchState[]>([]);
  const [current, setCurrent] = useState<MatchState>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [unreadableCount, setUnreadableCount] = useState(0);
  useEffect(() => {
    let active = true;
    let store: MatchStore | undefined;
    MatchStore.open()
      .then(async (s) => {
        store = s;
        const c = new Controller(s);
        const list = await c.listWithAvailability();
        if (active) {
          setController(c);
          setMatches(list.matches);
          setUnreadableCount(list.unreadableCount);
        } else s.close();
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
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!controller || busy) return;
    const data = new FormData(e.currentTarget);
    const player1 = crypto.randomUUID();
    const player2 = crypto.randomUUID();
    setBusy(true);
    setError("");
    try {
      const state = await controller.create({
        type: "create-match",
        id: crypto.randomUUID(),
        matchId: crypto.randomUUID(),
        expectedRevision: 0,
        players: [
          { id: player1, name: data.get("red") },
          { id: player2, name: data.get("blue") },
        ],
        armies: [
          { id: crypto.randomUUID(), color: "red", playerId: player1 },
          { id: crypto.randomUUID(), color: "blue", playerId: player2 },
        ],
        battlefield: data.get("battlefield"),
      });
      setCurrent(state);
      setMatches((saved) =>
        saved.some((match) => match.id === state.id)
          ? saved
          : [...saved, state],
      );
    } catch {
      setError(
        "Match could not be saved. Check the names, battlefield, and browser storage, then try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function open(id: string) {
    if (!controller) return;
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
        <p className="eyebrow">LOCAL COMPANION · FOUNDATION</p>
        <h1>TABS HORSE</h1>
        <p>Match setup foundation. Gameplay is not available in this build.</p>
      </header>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {current ? (
        <section className="panel">
          <button className="secondary" onClick={() => setCurrent(undefined)}>
            All matches
          </button>
          <h2>{current.battlefield}</h2>
          <p>Saved match · Setup</p>
          <div className="armies">
            {current.armies.map((army) => (
              <article className={army.color} key={army.id}>
                <h3>{army.color} army</h3>
                <p>
                  {
                    current.players.find(
                      (player) => player.id === army.playerId,
                    )?.name
                  }
                </p>
              </article>
            ))}
          </div>
        </section>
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
                {matches.map((m) => (
                  <li key={m.id}>
                    <button
                      className="secondary"
                      onClick={() => void open(m.id)}
                    >
                      {m.battlefield} · {m.players[0].name} /{" "}
                      {m.players[1].name}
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
