import {
  eventSchema,
  replay,
  type MatchEvent,
  type MatchState,
} from "../domain/match";

export class StoreError extends Error {}
type EventEnvelope = { matchId: string; commandId: string; sequence: number };
type Session = { revision: number; value: unknown };
type ImportedMatch = {
  id: string;
  history: readonly EventEnvelope[];
  session: Session;
};
type AppendOptions<T extends { revision: number }> = {
  matchId: string;
  commandId: string;
  expectedRevision: number;
  command: unknown;
  propose: (history: unknown[], session: Session) => readonly EventEnvelope[];
  project: (history: unknown[]) => T;
  session?: { expectedRevision: number; update: (session: unknown) => unknown };
};
export class MatchStore {
  constructor(private db: IDBDatabase) {}
  static open(): Promise<MatchStore> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("tabs-horse", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore("matches", { keyPath: "id" });
        db.createObjectStore("events", { keyPath: ["matchId", "sequence"] });
        db.createObjectStore("commands", { keyPath: "id" });
      };
      request.onsuccess = () => resolve(new MatchStore(request.result));
      request.onerror = () => reject(request.error);
      request.onblocked = () =>
        reject(new StoreError("Storage upgrade blocked by another tab."));
    });
  }
  close() {
    this.db.close();
  }
  async commit(event: MatchEvent): Promise<MatchState> {
    return (await this.commitCreation(event)).state;
  }
  async commitCreation(event: MatchEvent) {
    event = eventSchema.parse(event);
    return this.append({
      matchId: event.matchId,
      commandId: event.commandId,
      expectedRevision: 0,
      command: event.payload,
      propose: () => [event],
      project: replay,
    });
  }
  async append<T extends { revision: number }>(
    options: AppendOptions<T>,
  ): Promise<{ state: T; appended: boolean; session: Session }> {
    const { matchId, commandId, expectedRevision, command, propose, project } =
      options;
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)
      throw new StoreError("Invalid expected revision.");
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(
        ["matches", "events", "commands"],
        "readwrite",
      );
      const matches = tx.objectStore("matches");
      const commands = tx.objectStore("commands");
      const events = tx.objectStore("events");
      const previous = commands.get(commandId);
      const existing = matches.get(matchId);
      const history = events.getAll(this.historyRange(matchId));
      let failure: unknown;
      let result: { state: T; appended: boolean; session: Session };
      history.onsuccess = () => {
        try {
          const entries = history.result;
          if (existing.result?.deleted)
            throw new StoreError("This saved match was deleted.");
          const revision = existing.result?.revision ?? 0;
          const session: Session = existing.result?.session ?? {
            revision: 0,
            value: null,
          };
          if (entries.length !== revision)
            throw new StoreError("Saved match is inconsistent.");
          if (previous.result) {
            // The first preview stored the creation event as its command receipt.
            const original =
              previous.result.command ?? previous.result.event?.payload;
            if (JSON.stringify(original) !== JSON.stringify(command)) {
              throw new StoreError(
                "Command ID was already used for a different action.",
              );
            }
            result = { state: project(entries), appended: false, session };
            return;
          }
          if (revision !== expectedRevision)
            throw new StoreError("Match revision is stale.");
          if (
            options.session &&
            (!existing.result ||
              options.session.expectedRevision !== session.revision)
          )
            throw new StoreError("Pending session revision is stale.");
          const batch = propose(entries, session);
          if (
            (!batch.length && !options.session) ||
            !batch.every(
              (event, index) =>
                event.matchId === matchId &&
                event.commandId === commandId &&
                event.sequence === revision + index + 1,
            )
          )
            throw new StoreError("Event batch is empty or out of order.");
          const state = project([...entries, ...batch]);
          if (state.revision !== revision + batch.length)
            throw new StoreError("Projected revision is inconsistent.");
          for (const event of batch) events.add(event);
          const updatedSession = options.session
            ? {
                revision: session.revision + 1,
                value: options.session.update(session.value),
              }
            : session;
          matches.put({
            id: matchId,
            revision: state.revision,
            session: updatedSession,
          });
          commands.add({ id: commandId, matchId, command });
          result = { state, appended: true, session: updatedSession };
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new StoreError("Save failed."));
      tx.onerror = () => {
        /* onabort reports the failure */
      };
    });
  }
  private historyRange(matchId: string) {
    return IDBKeyRange.bound([matchId, 0], [matchId, Number.MAX_SAFE_INTEGER]);
  }
  async restoreNew({ id, history, session }: ImportedMatch): Promise<void> {
    if (
      !history.length ||
      !history.every(
        (event, index) => event.matchId === id && event.sequence === index + 1,
      )
    )
      throw new StoreError("Imported match history is out of order.");
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(
        ["matches", "events", "commands"],
        "readwrite",
      );
      const matches = tx.objectStore("matches");
      const events = tx.objectStore("events");
      const commands = tx.objectStore("commands");
      const existing = matches.get(id);
      let failure: Error | undefined;
      existing.onsuccess = () => {
        if (existing.result && !existing.result.deleted) {
          failure = new StoreError(
            "This match already exists. Choose Import as copy to keep both matches.",
          );
          tx.abort();
          return;
        }
        matches.put({ id, revision: history.length, session });
        for (const commandId of new Set(
          history.map(({ commandId }) => commandId),
        ))
          commands.add({ id: commandId, matchId: id });
        for (const event of history) events.add(event);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(
          failure ??
            (tx.error?.name === "ConstraintError"
              ? new StoreError(
                  "A command from this match is already saved. Choose Import as copy to keep both matches.",
                )
              : tx.error) ??
            new StoreError("Match import failed."),
        );
    });
  }
  async remove(
    matchId: string,
    expectedRevision: number,
    expectedSessionRevision: number,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(
        ["matches", "events", "commands"],
        "readwrite",
      );
      const matches = tx.objectStore("matches");
      const current = matches.get(matchId);
      const history = tx.objectStore("events");
      let failure: Error | undefined;
      current.onsuccess = () => {
        const match = current.result;
        if (
          !match ||
          match.deleted ||
          match.revision !== expectedRevision ||
          (match.session?.revision ?? 0) !== expectedSessionRevision
        ) {
          failure = new StoreError(
            "This match changed or was already deleted. Open it again before deleting.",
          );
          tx.abort();
          return;
        }
        const oldEvents = history.getAll(this.historyRange(matchId));
        oldEvents.onsuccess = () => {
          const recordedIds = new Set(
            oldEvents.result.map((event) => event.commandId),
          );
          const receipts = tx.objectStore("commands").openCursor();
          receipts.onsuccess = () => {
            const cursor = receipts.result;
            if (!cursor) return;
            const receipt = cursor.value;
            if (
              receipt.matchId === matchId ||
              receipt.command?.matchId === matchId ||
              receipt.event?.matchId === matchId ||
              recordedIds.has(receipt.id)
            )
              cursor.delete();
            cursor.continue();
          };
          history.delete(this.historyRange(matchId));
          // Keep only the identity so an old create retry cannot restore a save.
          matches.put({ id: matchId, deleted: true });
        };
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new StoreError("Match deletion failed."));
    });
  }
  async load(matchId: string): Promise<MatchState> {
    return (await this.read(matchId, replay)).state;
  }
  async read<T extends { id: string; revision: number }>(
    matchId: string,
    project: (history: unknown[]) => T,
  ): Promise<{ state: T; session: Session }> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(["matches", "events"], "readonly");
      const meta = tx.objectStore("matches").get(matchId);
      const history = tx
        .objectStore("events")
        .getAll(this.historyRange(matchId));
      tx.oncomplete = () => {
        try {
          const state = project(history.result);
          if (
            !meta.result ||
            meta.result.revision !== state.revision ||
            state.id !== matchId
          )
            throw new StoreError("Saved match is inconsistent.");
          resolve({
            state,
            session: meta.result.session ?? { revision: 0, value: null },
          });
        } catch (e) {
          reject(e);
        }
      };
      tx.onabort = () => reject(tx.error ?? new StoreError("Load failed."));
    });
  }
  async list(): Promise<MatchState[]> {
    return (await this.listWithAvailability()).matches;
  }
  async listWithAvailability(): Promise<{
    matches: MatchState[];
    unreadableCount: number;
  }> {
    return this.listProjected(replay);
  }
  async listProjected<T extends { id: string; revision: number }>(
    project: (history: unknown[]) => T,
  ): Promise<{ matches: T[]; unreadableCount: number }> {
    const ids: string[] = await new Promise((resolve, reject) => {
      const tx = this.db.transaction("matches", "readonly");
      const request = tx.objectStore("matches").getAll();
      tx.oncomplete = () =>
        resolve(
          request.result.flatMap((match) => (match.deleted ? [] : [match.id])),
        );
      tx.onabort = () => reject(tx.error);
    });
    const results = await Promise.allSettled(
      ids.map(async (id) => (await this.read(id, project)).state),
    );
    const matches = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    return { matches, unreadableCount: results.length - matches.length };
  }
}
