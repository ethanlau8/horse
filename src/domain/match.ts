import { z } from "zod";

const id = z.uuid();
const name = z.string().trim().min(1).max(80);
export const createCommandSchema = z
  .strictObject({
    type: z.literal("create-match"),
    id,
    matchId: id,
    expectedRevision: z.literal(0),
    players: z.tuple([
      z.strictObject({ id, name }),
      z.strictObject({ id, name }),
    ]),
    armies: z.tuple([
      z.strictObject({ id, color: z.literal("red"), playerId: id }),
      z.strictObject({ id, color: z.literal("blue"), playerId: id }),
    ]),
    battlefield: name,
  })
  .superRefine((c, ctx) => {
    const ids = [
      c.matchId,
      c.id,
      ...c.players.map((p) => p.id),
      ...c.armies.map((a) => a.id),
    ];
    if (
      new Set(ids).size !== ids.length ||
      c.armies[0].playerId !== c.players[0].id ||
      c.armies[1].playerId !== c.players[1].id
    )
      ctx.addIssue({
        code: "custom",
        message:
          "Identities must be distinct and each army assigned to one player.",
      });
  });
export type CreateCommand = z.infer<typeof createCommandSchema>;
export const eventSchema = z.strictObject({
  type: z.literal("match-created"),
  id,
  commandId: id,
  matchId: id,
  sequence: z.literal(1),
  payload: createCommandSchema,
});
export type MatchEvent = z.infer<typeof eventSchema>;
export type MatchState = {
  id: string;
  revision: number;
  players: CreateCommand["players"];
  armies: CreateCommand["armies"];
  battlefield: string;
  status: "setup";
};

export function decide(input: unknown): MatchEvent {
  const c = createCommandSchema.parse(input);
  return {
    type: "match-created",
    id: c.id,
    commandId: c.id,
    matchId: c.matchId,
    sequence: 1,
    payload: c,
  };
}
export function replay(input: unknown): MatchState {
  const events = z.array(eventSchema).length(1).parse(input);
  const e = events[0];
  if (
    e.id !== e.commandId ||
    e.commandId !== e.payload.id ||
    e.matchId !== e.payload.matchId
  )
    throw new Error("Invalid event identity");
  const c = e.payload;
  return {
    id: c.matchId,
    revision: 1,
    players: c.players,
    armies: c.armies,
    battlefield: c.battlefield,
    status: "setup",
  };
}
