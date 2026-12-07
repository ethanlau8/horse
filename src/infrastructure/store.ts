import {
  eventSchema,
  replay,
  type MatchEvent,
  type MatchState,
} from "../domain/match";

export class StoreError extends Error {}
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
    event = eventSchema.parse(event);
    const state = replay([event]);
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(
        ["matches", "events", "commands"],
        "readwrite",
      );
      const matches = tx.objectStore("matches");
      const commands = tx.objectStore("commands");
      let failure: Error | undefined;
      const abort = (message: string) => {
        failure = new StoreError(message);
        tx.abort();
      };
      const previous = commands.get(event.commandId);
      previous.onsuccess = () => {
        if (previous.result) {
          if (JSON.stringify(previous.result.event) !== JSON.stringify(event))
            return abort("Command ID was already used for a different action.");
          return;
        }
        const existing = matches.get(event.matchId);
        existing.onsuccess = () => {
          if (existing.result)
            return abort("Match already exists or revision is stale.");
          matches.add({ id: event.matchId, revision: 1 });
          tx.objectStore("events").add(event);
          commands.add({ id: event.commandId, event });
        };
      };
      tx.oncomplete = () => resolve(state);
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new StoreError("Save failed."));
      tx.onerror = () => {
        /* onabort reports the failure */
      };
    });
  }
  async load(matchId: string): Promise<MatchState> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(["matches", "events"], "readonly");
      const meta = tx.objectStore("matches").get(matchId);
      const history = tx
        .objectStore("events")
        .getAll(
          IDBKeyRange.bound([matchId, 0], [matchId, Number.MAX_SAFE_INTEGER]),
        );
      tx.oncomplete = () => {
        try {
          const state = replay(history.result);
          if (
            !meta.result ||
            meta.result.revision !== state.revision ||
            state.id !== matchId
          )
            throw new StoreError("Saved match is inconsistent.");
          resolve(state);
        } catch (e) {
          reject(e);
        }
      };
      tx.onabort = () => reject(tx.error ?? new StoreError("Load failed."));
    });
  }
  async list(): Promise<MatchState[]> {
    const ids: string[] = await new Promise((resolve, reject) => {
      const tx = this.db.transaction("matches", "readonly");
      const request = tx.objectStore("matches").getAllKeys();
      tx.oncomplete = () => resolve(request.result as string[]);
      tx.onabort = () => reject(tx.error);
    });
    return Promise.all(ids.map((id) => this.load(id)));
  }
}
