import { z } from "zod";
import {
  discardCandidate,
  revealCandidate,
  selectionSessionSchema,
} from "../domain/candidate";
import { standardFactionSchema } from "../domain/catalogue";
import { lifecycleActionSchema } from "../domain/lifecycle";
import { decide } from "../domain/match";
import {
  nextDraw,
  ordinarySnapshot,
  recordedUnit,
  replayPlay,
  type PlayAction,
} from "../domain/play";
import type { RandomInteger } from "../domain/selection";
import type { MatchStore } from "../infrastructure/store";

const id = z.string().min(1);
const actionSchema = z.union([
  lifecycleActionSchema,
  z.strictObject({
    type: z.literal("opening-initiative"),
    method: z.literal("manual"),
    firstPlayerId: id,
    advanced: z.boolean().optional(),
    supportsBugDlc: z.boolean().optional(),
    roundSequence: z.literal("sequential").optional(),
  }),
  z.strictObject({
    type: z.literal("opening-initiative"),
    method: z.enum(["coin", "dice"]),
    advanced: z.boolean().optional(),
    supportsBugDlc: z.boolean().optional(),
    roundSequence: z.literal("sequential").optional(),
  }),
  z.strictObject({ type: z.literal("reveal-draw") }),
  z.strictObject({
    type: z.literal("confirm-supplement"),
    operatorPlayerId: id,
  }),
  z.strictObject({
    type: z.enum(["confirm-draw", "reroll-draw", "exclude-and-reroll"]),
    candidateId: id,
  }),
  z.strictObject({
    type: z.literal("choose-faction"),
    factionId: standardFactionSchema,
  }),
  z.strictObject({ type: z.literal("waive-comeback"), obligationId: id }),
  z.strictObject({ type: z.literal("ack-boundary"), id }),
  z.strictObject({ type: z.literal("choose-tank"), id, optionId: id }),
  z.strictObject({
    type: z.literal("choose-rebuild-factions"),
    id,
    factionIds: z.tuple([standardFactionSchema, standardFactionSchema]),
  }),
  z.strictObject({
    type: z.literal("resolve-deletion"),
    id,
    result: z.discriminatedUnion("type", [
      z.strictObject({ type: z.literal("paid") }),
      z.strictObject({ type: z.literal("waive") }),
      z.strictObject({ type: z.literal("free"), awardId: id }),
    ]),
  }),
]);
const commandSchema = z.strictObject({
  id: z.uuid(),
  matchId: z.uuid(),
  expectedRevision: z.int().positive(),
  expectedSessionRevision: z.int().nonnegative(),
  action: actionSchema,
});

export class PlayController {
  constructor(
    private readonly store: MatchStore,
    private readonly random: RandomInteger,
  ) {}

  async load(matchId: string) {
    const view = await this.store.read(matchId, replayPlay);
    return {
      state: view.state,
      sessionRevision: view.session.revision,
      session: selectionSessionSchema.parse(view.session.value),
    };
  }

  list() {
    return this.store.listProjected(replayPlay);
  }

  async create(input: unknown) {
    const event = decide(input);
    const result = await this.store.append({
      matchId: event.matchId,
      commandId: event.commandId,
      expectedRevision: 0,
      command: event.payload,
      propose: () => [event],
      project: replayPlay,
    });
    return {
      state: result.state,
      sessionRevision: result.session.revision,
      session: selectionSessionSchema.parse(result.session.value),
    };
  }

  async execute(input: unknown) {
    const command = commandSchema.parse(input);
    const { action } = command;
    let nextSession: z.infer<typeof selectionSessionSchema>;
    const changesSession =
      action.type === "reveal-draw" ||
      action.type === "confirm-draw" ||
      action.type === "reroll-draw" ||
      action.type === "exclude-and-reroll" ||
      action.type === "waive-comeback";
    const result = await this.store.append({
      matchId: command.matchId,
      commandId: command.id,
      expectedRevision: command.expectedRevision,
      command,
      project: replayPlay,
      session: changesSession
        ? {
            expectedRevision: command.expectedSessionRevision,
            update: () => nextSession,
          }
        : undefined,
      propose: (history, session) => {
        const state = replayPlay(history);
        const pending = selectionSessionSchema.parse(session.value);
        let payload: PlayAction;
        switch (action.type) {
          case "reveal-draw":
          case "reroll-draw":
          case "exclude-and-reroll": {
            const draw = nextDraw(state);
            if (!draw) throw new Error("There is no draw to reveal.");
            const previous =
              action.type === "reveal-draw"
                ? pending
                : discardCandidate(
                    pending,
                    action.candidateId,
                    action.type === "exclude-and-reroll",
                  );
            nextSession = revealCandidate({
              id: command.id,
              obligation: draw.obligation,
              pool: draw.pool,
              session: previous,
              random: this.random,
              context: draw.context,
            });
            return [];
          }
          case "confirm-draw": {
            const candidate = pending?.candidate;
            if (candidate?.id !== action.candidateId)
              throw new Error("This candidate is no longer pending.");
            nextSession = null;
            payload = {
              type: "candidate-confirmed",
              candidate,
              unit: recordedUnit(state, candidate),
            };
            break;
          }
          case "opening-initiative": {
            if (state.opening)
              throw new Error("Opening priority is already committed.");
            if (action.method === "manual")
              payload = {
                type: "opening-resolved",
                method: "manual",
                firstPlayerId: action.firstPlayerId,
                ruleset: ordinarySnapshot(
                  action.advanced,
                  action.supportsBugDlc,
                  action.roundSequence,
                ),
              };
            else if (action.method === "coin")
              payload = {
                type: "opening-resolved",
                method: "coin",
                firstPlayerId: state.lifecycle.playerIds[this.random(2)],
                ruleset: ordinarySnapshot(
                  action.advanced,
                  action.supportsBugDlc,
                  action.roundSequence,
                ),
              };
            else {
              const rolls: [number, number][] = [];
              let left: number;
              let right: number;
              do {
                left = this.random(6) + 1;
                right = this.random(6) + 1;
                rolls.push([left, right]);
                if (rolls.length === 100 && left === right)
                  throw new Error("Dice could not decide priority. Try again.");
              } while (left === right);
              payload = {
                type: "opening-resolved",
                method: "dice",
                ruleset: ordinarySnapshot(
                  action.advanced,
                  action.supportsBugDlc,
                  action.roundSequence,
                ),
                firstPlayerId: state.lifecycle.playerIds[left > right ? 0 : 1],
                rolls,
              };
            }
            break;
          }
          case "choose-faction":
            payload = { type: "faction-chosen", faction: action.factionId };
            break;
          case "waive-comeback":
            nextSession = null;
            payload = action;
            break;
          case "ack-boundary":
            payload = {
              type: "boundary-acknowledged",
              instructionId: action.id,
            };
            break;
          case "choose-tank":
            payload = {
              type: "tank-choice",
              choiceId: action.id,
              unitId: action.optionId,
            };
            break;
          case "choose-rebuild-factions":
            payload = {
              type: "rebuild-factions",
              selectionId: action.id,
              factions: action.factionIds,
            };
            break;
          case "resolve-deletion":
            payload = {
              type: "deletion-confirmed",
              selectionId: action.id,
              report:
                action.result.type === "free"
                  ? { type: "free-unit", awardId: action.result.awardId }
                  : {
                      type:
                        action.result.type === "paid"
                          ? "paid-unit"
                          : "no-legal-target",
                    },
            };
            break;
          default:
            payload = action;
        }
        return [
          {
            type: "match-played",
            id: command.id,
            commandId: command.id,
            matchId: command.matchId,
            sequence: state.revision + 1,
            payload,
          },
        ];
      },
    });
    return {
      state: result.state,
      sessionRevision: result.session.revision,
      session: selectionSessionSchema.parse(result.session.value),
    };
  }
}
