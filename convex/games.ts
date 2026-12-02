import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { GameState } from "../lib/game-engine";
import {
  callEightBall,
  cancelGame,
  confirmWin,
  forfeitGame,
  recordShot,
  startGame as startGameEngine,
} from "../lib/game-engine";
import {
  assertNoActiveGame,
  gameDocToState,
  loadGameOrThrow,
  persistGameState,
  publicGameView,
  validateStartPlayers,
} from "./lib/gameHelpers";
import { gameStateToPatch } from "./lib/gamePersistence";
import {
  breakMethod as breakMethodValidator,
  pocketId as pocketIdValidator,
  shotKind as shotKindValidator,
} from "./lib/gameValidators";
import { masterAdminQueryArgs } from "./lib/validators";
import {
  requireKioskSession,
  requireLeagueReadSession,
  requireMasterAdminSession,
} from "./lib/sessions";

const readSessionArgs = {
  sessionToken: v.string(),
  now: v.number(),
};

const kioskGameArgs = {
  sessionToken: v.string(),
  gameId: v.id("games"),
};

export const getActiveGame = query({
  args: readSessionArgs,
  handler: async (ctx, { sessionToken, now }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);

    const active = await ctx.db
      .query("games")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .first();

    if (!active) return null;

    return publicGameView(active, gameDocToState(active));
  },
});

export const getActiveGameForLeague = query({
  args: {
    ...readSessionArgs,
    leagueId: v.id("leagues"),
  },
  handler: async (ctx, { sessionToken, now, leagueId }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);

    const active = await ctx.db
      .query("games")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .first();

    if (!active || active.leagueId !== leagueId) return null;

    return publicGameView(active, gameDocToState(active));
  },
});

export const getGame = query({
  args: {
    ...readSessionArgs,
    gameId: v.id("games"),
  },
  handler: async (ctx, { sessionToken, now, gameId }) => {
    await requireLeagueReadSession(ctx, sessionToken, now);
    const { doc, state } = await loadGameOrThrow(ctx, gameId);
    return publicGameView(doc, state);
  },
});

export const startGame = mutation({
  args: {
    sessionToken: v.string(),
    leagueId: v.id("leagues"),
    playerAId: v.id("players"),
    playerBId: v.id("players"),
    breakerId: v.id("players"),
    breakMethod: breakMethodValidator,
  },
  handler: async (
    ctx,
    {
      sessionToken,
      leagueId,
      playerAId,
      playerBId,
      breakerId,
      breakMethod: method,
    },
  ) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    await assertNoActiveGame(ctx);
    await validateStartPlayers(ctx, leagueId, playerAId, playerBId, breakerId);

    const state: GameState = startGameEngine({
      leagueId,
      playerAId,
      playerBId,
      breakerId,
      breakMethod: method,
    });

    const gameId = await ctx.db.insert("games", {
      leagueId,
      playerAId,
      playerBId,
      breakerId,
      breakMethod: method,
      ...gameStateToPatch(state),
    });

    const doc = await ctx.db.get(gameId);
    if (!doc) {
      throw new Error("Game not found");
    }

    return publicGameView(doc, state);
  },
});

export const recordGameShot = mutation({
  args: {
    ...kioskGameArgs,
    kind: shotKindValidator,
    ball: v.optional(v.number()),
    pocket: v.optional(pocketIdValidator),
  },
  handler: async (ctx, { sessionToken, gameId, kind, ball, pocket }) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    const { state } = await loadGameOrThrow(ctx, gameId);
    const next = recordShot(state, { kind, ball, pocket });
    const { doc } = await persistGameState(ctx, gameId, next);
    return publicGameView(doc, next);
  },
});

export const callGameEightBall = mutation({
  args: {
    ...kioskGameArgs,
    playerId: v.id("players"),
    pocket: pocketIdValidator,
  },
  handler: async (ctx, { sessionToken, gameId, playerId, pocket }) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    const { state } = await loadGameOrThrow(ctx, gameId);
    const next = callEightBall(state, playerId, pocket);
    const { doc } = await persistGameState(ctx, gameId, next);
    return publicGameView(doc, next);
  },
});

export const confirmGameWin = mutation({
  args: kioskGameArgs,
  handler: async (ctx, { sessionToken, gameId }) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    const { state } = await loadGameOrThrow(ctx, gameId);
    const next = confirmWin(state);
    const { doc } = await persistGameState(ctx, gameId, next);
    return publicGameView(doc, next);
  },
});

export const forfeitGameMutation = mutation({
  args: {
    ...kioskGameArgs,
    winnerId: v.id("players"),
  },
  handler: async (ctx, { sessionToken, gameId, winnerId }) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    const { state } = await loadGameOrThrow(ctx, gameId);
    const next = forfeitGame(state, winnerId);
    const { doc } = await persistGameState(ctx, gameId, next);
    return publicGameView(doc, next);
  },
});

export const cancelGameMutation = mutation({
  args: kioskGameArgs,
  handler: async (ctx, { sessionToken, gameId }) => {
    await requireKioskSession(ctx, sessionToken, Date.now());
    const { state } = await loadGameOrThrow(ctx, gameId);
    const next = cancelGame(state);
    const { doc } = await persistGameState(ctx, gameId, next);
    return publicGameView(doc, next);
  },
});

/** Master Admin can inspect active Game state for support. */
export const getActiveGameAdmin = query({
  args: masterAdminQueryArgs,
  handler: async (ctx, { sessionToken, now }) => {
    await requireMasterAdminSession(ctx, sessionToken, now);

    const active = await ctx.db
      .query("games")
      .withIndex("by_isActive", (q) => q.eq("isActive", true))
      .first();

    if (!active) return null;

    return publicGameView(active, gameDocToState(active));
  },
});
