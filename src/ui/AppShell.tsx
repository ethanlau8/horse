import type { ReactNode } from "react";

export type LobbyView = "home" | "setup" | "saved";
export type MatchView = "match" | "history" | "scoreboard";

type AppShellProps = {
  lobby: LobbyView;
  match?: MatchView;
  busy: boolean;
  onLobby: (view: LobbyView) => void;
  onMatch: (view: MatchView) => void;
  onExport: () => void;
  children: ReactNode;
};

export function AppShell({
  lobby,
  match,
  busy,
  onLobby,
  onMatch,
  onExport,
  children,
}: AppShellProps) {
  const lobbyButton = (view: LobbyView, label: string) => (
    <button
      type="button"
      disabled={busy}
      aria-current={!match && lobby === view ? "page" : undefined}
      onClick={() => onLobby(view)}
    >
      {label}
    </button>
  );
  const matchButton = (view: MatchView, label: string) => (
    <button
      type="button"
      aria-current={match === view ? "page" : undefined}
      onClick={() => onMatch(view)}
    >
      {label}
    </button>
  );
  return (
    <div className="app-shell">
      <nav className="app-shell__rail" aria-label="HORSE navigation">
        <div className="app-shell__brand">
          <span aria-hidden="true">H</span> HORSE
        </div>
        <p>Match flow</p>
        {lobbyButton("home", "Main menu")}
        {lobbyButton(
          "setup",
          lobby === "saved" && !match ? "New match" : "Match setup",
        )}
        {match &&
          matchButton(
            "match",
            match === "match" ? "Current action" : "Back to match",
          )}
        <p>Match tools</p>
        {match && matchButton("history", "Round history")}
        {lobbyButton("saved", match ? "All matches" : "Saved matches")}
        {match && matchButton("scoreboard", "Scoreboard")}
        {match && (
          <button type="button" onClick={onExport} disabled={busy}>
            Export match
          </button>
        )}
      </nav>
      <main
        className={
          match ? "app-shell__main app--match" : "app-shell__main app--lobby"
        }
      >
        {!match && <p className="app-shell__wordmark">TABS HORSE</p>}
        {children}
      </main>
    </div>
  );
}
