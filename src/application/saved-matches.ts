import { encodeMatchExport, parseMatchExport } from "./portability";
import { replayPlay } from "../domain/play";
import type { MatchStore } from "../infrastructure/store";

export class SavedMatches {
  constructor(
    private readonly store: MatchStore,
    private readonly newId: () => string,
  ) {}

  async export(matchId: string, exportedAt: string) {
    const { state, session } = await this.store.read(matchId, (history) => ({
      ...replayPlay(history),
      history,
    }));
    return encodeMatchExport({
      history: state.history,
      pendingSession: session,
      exportedAt,
    });
  }

  delete(matchId: string, revision: number, sessionRevision: number) {
    return this.store.remove(matchId, revision, sessionRevision);
  }

  async import(json: string, mode: "new" | "copy") {
    const { envelope, state } = parseMatchExport(json);
    if (mode === "new") {
      await this.store.restoreNew({
        id: state.id,
        history: envelope.history,
        session: envelope.pendingSession,
      });
      return state;
    }
    const id = this.newId();
    const history = envelope.history.map((event) => {
      const commandId = this.newId();
      return event.type === "match-created"
        ? {
            ...event,
            id: commandId,
            commandId,
            matchId: id,
            payload: { ...event.payload, id: commandId, matchId: id },
          }
        : { ...event, id: commandId, commandId, matchId: id };
    });
    // Choice and award identities derive from candidates or players, which are
    // scoped to a loaded match. Only the storage-level identities are remapped.
    const copy = replayPlay(history);
    await this.store.restoreNew({
      id,
      history,
      session: envelope.pendingSession,
    });
    return copy;
  }
}
