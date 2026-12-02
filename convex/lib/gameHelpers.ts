import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { hasRemainingPairingSlot } from "../../lib/league";
import { requireLeague } from "./leagues";
import { loadOfficialGamesForLeague } from "./officialGames";
import {
  gameDocToState,
  gameStateToPatch,
  loadGameOrThrow,
  publicGameView,
} from "./gamePersistence";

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
  const existing = await ctx.db.get(gameId);
  const completedAt =
    state.phase === "completed"
      ? (existing?.completedAt ?? Date.now())
      : undefined;

  await ctx.db.patch(gameId, gameStateToPatch(state, { completedAt }));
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
  const league = await requireLeague(ctx, leagueId);

  if (playerAId === playerBId) {
    throw new Error("A Game requires two different Players");
  }

  for (const playerId of [playerAId, playerBId] as const) {
    await assertPlayerOnLeagueRoster(ctx, leagueId, playerId);
  }

  if (breakerId !== playerAId && breakerId !== playerBId) {
    throw new Error("Breaker must be one of the Game Players");
  }

  const records = await loadOfficialGamesForLeague(ctx, leagueId);
  if (!hasRemainingPairingSlot(records, playerAId, playerBId, league.format)) {
    throw new Error("Pairing cap reached for these Players");
  }
}

export { publicGameView, loadGameOrThrow, gameDocToState };
