import { v } from "convex/values";
import schema from "../schema";

export const playerSummaryValidator = schema
  .doc("players")
  .pick("_id", "displayName", "nickname", "avatar", "blurb");

export const leagueSummaryValidator = schema
  .doc("leagues")
  .pick("_id", "name", "format", "status");

export const rosterPlayerValidator = v.object({
  rosterId: v.id("leagueRosters"),
  ...playerSummaryValidator.fields,
});

export const masterAdminQueryArgs = {
  sessionToken: v.string(),
  now: v.number(),
};

const playerDisplayFields = playerSummaryValidator.omit("_id", "blurb");

export const leagueTableRowValidator = v.object({
  playerId: v.id("players"),
  ...playerDisplayFields.fields,
  wins: v.number(),
  losses: v.number(),
  winStreak: v.number(),
  rank: v.number(),
});

export const playerStatsValidator = v.object({
  playerId: v.id("players"),
  ...playerDisplayFields.fields,
  gamesPlayed: v.number(),
  wins: v.number(),
  losses: v.number(),
  winStreak: v.number(),
  fouls: v.number(),
  misses: v.number(),
  ballsPotted: v.number(),
  favouriteBall: v.union(v.number(), v.null()),
});
