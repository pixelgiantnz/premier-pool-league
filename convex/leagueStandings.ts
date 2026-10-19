import { v } from "convex/values";
import {
  buildLeagueTable,
  buildPlayerStats,
  remainingOpponents,
} from "../lib/league";
import { query } from "./_generated/server";
import { loadOfficialGamesForLeague } from "./lib/officialGames";
import { requireLeague } from "./lib/leagues";
import { loadRosterPlayers } from "./lib/players";
import { getSessionByToken } from "./lib/sessions";
import {
  leagueTableRowValidator,
  playerStatsValidator,
  rosterPlayerValidator,
} from "./lib/validators";
import {
  tierAllowsLeagueRead,
  type AccessTier,
} from "../lib/auth/tiers";

const readSessionArgs = {
  sessionToken: v.string(),
  now: v.number(),
};

async function requireLeagueReadSession(
  ctx: Parameters<typeof getSessionByToken>[0],
  sessionToken: string,
  now: number,
) {
  const session = await getSessionByToken(ctx, sessionToken, now);
  if (!session || !tierAllowsLeagueRead(session.tier as AccessTier)) {
    throw new Error("Viewer session required");
  }
  return session;
}

export const getLeagueTable = query({
  args: {
    ...readSessionArgs,
    leagueId: v.id("leagues"),
  },
  returns: v.array(leagueTableRowValidator),
  handler: async (ctx, { sessionToken, now, leagueId }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);
    await requireLeague(ctx, leagueId);
    const roster = await loadRosterPlayers(ctx, leagueId);
    const records = await loadOfficialGamesForLeague(ctx, leagueId);

    const table = buildLeagueTable(
      roster.map((player) => player._id),
      records,
    );

    const rosterById = new Map(
      roster.map((player) => [player._id, player]),
    );

    return table
      .filter((row) => rosterById.has(row.playerId))
      .map((row) => {
        const player = rosterById.get(row.playerId)!;
        return {
          ...row,
          displayName: player.displayName,
          nickname: player.nickname,
          avatar: player.avatar,
        };
      });
  },
});

export const getRemainingOpponents = query({
  args: {
    ...readSessionArgs,
    leagueId: v.id("leagues"),
    playerId: v.id("players"),
  },
  returns: v.array(rosterPlayerValidator),
  handler: async (ctx, { sessionToken, now, leagueId, playerId }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);
    const league = await requireLeague(ctx, leagueId);
    const roster = await loadRosterPlayers(ctx, leagueId);
    const records = await loadOfficialGamesForLeague(ctx, leagueId);

    const onRoster = roster.some((player) => player._id === playerId);
    if (!onRoster) {
      throw new Error("Player is not on this League roster");
    }

    const opponentIds = remainingOpponents(
      roster.map((player) => player._id),
      playerId,
      league.format,
      records,
    );

    const rosterById = new Map(
      roster.map((player) => [player._id, player]),
    );

    return opponentIds
      .map((id) => rosterById.get(id))
      .filter((player): player is NonNullable<typeof player> => player !== undefined);
  },
});

export const getLeaguePlayerStats = query({
  args: {
    ...readSessionArgs,
    leagueId: v.id("leagues"),
  },
  returns: v.array(playerStatsValidator),
  handler: async (ctx, { sessionToken, now, leagueId }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);
    await requireLeague(ctx, leagueId);
    const roster = await loadRosterPlayers(ctx, leagueId);
    const records = await loadOfficialGamesForLeague(ctx, leagueId);

    return roster.map((player) => {
      const stats = buildPlayerStats(player._id, records);
      return {
        ...stats,
        displayName: player.displayName,
        nickname: player.nickname,
        avatar: player.avatar,
      };
    });
  },
});
