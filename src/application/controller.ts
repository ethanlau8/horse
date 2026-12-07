import { decide, type MatchState } from "../domain/match";
import { MatchStore } from "../infrastructure/store";

export class Controller {
  private listeners = new Set<(state: MatchState) => void>();
  constructor(private store: MatchStore) {}
  subscribe(listener: (state: MatchState) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  async create(input: unknown) {
    const state = await this.store.commit(decide(input));
    this.listeners.forEach((listener) => listener(state));
    return state;
  }
  load(id: string) {
    return this.store.load(id);
  }
  list() {
    return this.store.list();
  }
}
