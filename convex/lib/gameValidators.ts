import { v } from "convex/values";

export const breakMethod = v.union(v.literal("chosen"), v.literal("lag"));

export const ballGroup = v.union(v.literal("solids"), v.literal("stripes"));

export const pocketId = v.union(
  v.literal("topLeft"),
  v.literal("topMiddle"),
  v.literal("topRight"),
  v.literal("bottomLeft"),
  v.literal("bottomMiddle"),
  v.literal("bottomRight"),
);

export const gamePhase = v.union(
  v.literal("break"),
  v.literal("open"),
  v.literal("assigned"),
  v.literal("pendingWin"),
  v.literal("completed"),
);

export const shotKind = v.union(v.literal("pot"), v.literal("miss"), v.literal("foul"));

export const gameEventKind = v.union(
  v.literal("break"),
  v.literal("turn"),
  v.literal("shot"),
);

export const gameEvent = v.object({
  seq: v.number(),
  kind: gameEventKind,
  playerId: v.id("players"),
  shotKind: v.optional(shotKind),
  ball: v.optional(v.number()),
  pocket: v.optional(pocketId),
});

export const gameOutcomeKind = v.union(
  v.literal("win"),
  v.literal("forfeit"),
  v.literal("cancel"),
);
