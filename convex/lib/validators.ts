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

export const leagueTableRowValidator = v.object({
  playerId: v.id("players"),
  displayName: v.string(),
  nickname: v.string(),
  avatar: v.string(),
  wins: v.number(),
  losses: v.number(),
  winStreak: v.number(),
  rank: v.number(),
});

export const playerStatsValidator = v.object({
  playerId: v.id("players"),
  displayName: v.string(),
  nickname: v.string(),
  avatar: v.string(),
  gamesPlayed: v.number(),
  wins: v.number(),
  losses: v.number(),
  winStreak: v.number(),
  fouls: v.number(),
  misses: v.number(),
  ballsPotted: v.number(),
  favouriteBall: v.union(v.number(), v.null()),
});
