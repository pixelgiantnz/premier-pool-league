import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  ballGroup,
  breakMethod,
  gameEvent,
  gameOutcomeKind,
  gamePhase,
  pocketId,
} from "./lib/gameValidators";

export const sessionTier = v.union(
  v.literal("viewer"),
  v.literal("kiosk"),
  v.literal("masterAdmin"),
);

export const leagueFormat = v.union(
  v.literal("singleRoundRobin"),
  v.literal("doubleRoundRobin"),
);

export const leagueStatus = v.union(v.literal("active"), v.literal("past"));

export default defineSchema({
  masterAdmins: defineTable({
    email: v.string(),
    passwordHash: v.string(),
  }).index("by_email", ["email"]),

  platformSettings: defineTable({
    platformPasswordHash: v.optional(v.string()),
    kioskPasswordHash: v.optional(v.string()),
  }),

  sessions: defineTable({
    token: v.string(),
    tier: sessionTier,
    masterAdminId: v.optional(v.id("masterAdmins")),
    expiresAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_expiresAt", ["expiresAt"]),

  leagues: defineTable({
    name: v.string(),
    format: leagueFormat,
    status: leagueStatus,
  }).index("by_status", ["status"]),

  players: defineTable({
    displayName: v.string(),
    nickname: v.string(),
    avatar: v.string(),
    blurb: v.optional(v.string()),
  }),

  leagueRosters: defineTable({
    leagueId: v.id("leagues"),
    playerId: v.id("players"),
  })
    .index("by_league", ["leagueId"])
    .index("by_player", ["playerId"])
    .index("by_league_and_player", ["leagueId", "playerId"]),

  games: defineTable({
    leagueId: v.id("leagues"),
    playerAId: v.id("players"),
    playerBId: v.id("players"),
    breakerId: v.id("players"),
    breakMethod,
    phase: gamePhase,
    activePlayerId: v.id("players"),
    playerAGroup: v.optional(ballGroup),
    playerBGroup: v.optional(ballGroup),
    pottedBalls: v.array(v.number()),
    calledEightPlayerId: v.optional(v.id("players")),
    calledEightPocket: v.optional(pocketId),
    pendingWinnerId: v.optional(v.id("players")),
    outcomeKind: v.optional(gameOutcomeKind),
    outcomeWinnerId: v.optional(v.id("players")),
    countsTowardPairing: v.boolean(),
    isActive: v.boolean(),
    events: v.optional(v.array(gameEvent)),
    completedAt: v.optional(v.number()),
  })
    .index("by_isActive", ["isActive"])
    .index("by_league", ["leagueId"]),
});
