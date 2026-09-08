import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireLeague } from "./lib/leagues";
import {
  gameDocToState,
  gameStateToPatch,
  loadGameOrThrow,
  publicGameView,
} from "./lib/gamePersistence";
import { requireKioskSession } from "./lib/sessions";

type DbCtx = QueryCtx | MutationCtx;

export async function assertNoActiveGame(ctx: DbCtx) {
  const active = await ctx.db
    .query("games")
    .withIndex("by_isActive", (q) => q.eq("isActive", true))
    .first();

  if (active) {
    throw new Error("An active Game is already in progress");
  }
}

export async function assertPlayerOnLeagueRoster(
  ctx: DbCtx,
  leagueId: Id<"leagues">,
  playerId: Id<"players">,
) {
  const entry = await ctx.db
    .query("leagueRosters")
    .withIndex("by_league_and_player", (q) =>
      q.eq("leagueId", leagueId).eq("playerId", playerId),
    )
    .unique();

  if (!entry) {
    throw new Error("Player is not on this League roster");
  }
}

export async function persistGameState(
  ctx: MutationCtx,
  gameId: Id<"games">,
  state: ReturnType<typeof gameDocToState>,
) {
  await ctx.db.patch(gameId, gameStateToPatch(state));
  const doc = await ctx.db.get(gameId);
  if (!doc) {
    throw new Error("Game not found");
  }
  return { doc, state };
}

export async function validateStartPlayers(
  ctx: DbCtx,
  leagueId: Id<"leagues">,
  playerAId: Id<"players">,
  playerBId: Id<"players">,
  breakerId: Id<"players">,
) {
  await requireLeague(ctx, leagueId);

  if (playerAId === playerBId) {
    throw new Error("A Game requires two different Players");
  }

  for (const playerId of [playerAId, playerBId] as const) {
    await assertPlayerOnLeagueRoster(ctx, leagueId, playerId);
  }

  if (breakerId !== playerAId && breakerId !== playerBId) {
    throw new Error("Breaker must be one of the Game Players");
  }
}

export { publicGameView, loadGameOrThrow, gameDocToState };
