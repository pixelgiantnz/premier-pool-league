import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

describe("leagueStandings", () => {
  it("returns Remaining opponents respecting single round-robin cap", async () => {
    const t = convexTest(schema, modules);

    const { sessionToken, leagueId, aliceId, bobId, carolId } = await t.run(
      async (ctx) => {
        const leagueId = await ctx.db.insert("leagues", {
          name: "Office",
          format: "singleRoundRobin",
          status: "active",
        });
        const aliceId = await ctx.db.insert("players", {
          displayName: "Alice",
          nickname: "ace",
          avatar: "🎱",
        });
        const bobId = await ctx.db.insert("players", {
          displayName: "Bob",
          nickname: "break",
          avatar: "🎱",
        });
        const carolId = await ctx.db.insert("players", {
          displayName: "Carol",
          nickname: "cue",
          avatar: "🎱",
        });

        for (const playerId of [aliceId, bobId, carolId] as const) {
          await ctx.db.insert("leagueRosters", { leagueId, playerId });
        }

        await ctx.db.insert("games", {
          leagueId,
          playerAId: aliceId,
          playerBId: bobId,
          breakerId: aliceId,
          breakMethod: "chosen",
          phase: "completed",
          activePlayerId: aliceId,
          pottedBalls: [],
          countsTowardPairing: true,
          isActive: false,
          outcomeKind: "win",
          outcomeWinnerId: aliceId,
          completedAt: 1,
          events: [],
        });

        await ctx.db.insert("sessions", {
          token: "viewer-token",
          tier: "viewer",
          expiresAt: Date.now() + 60_000,
        });

        return {
          sessionToken: "viewer-token",
          leagueId,
          aliceId,
          bobId,
          carolId,
        };
      },
    );

    const now = Date.now();
    const opponents = await t.query(api.leagueStandings.getRemainingOpponents, {
      sessionToken,
      now,
      leagueId,
      playerId: aliceId,
    });

    expect(opponents.map((player) => player._id)).toEqual([carolId]);

    const table = await t.query(api.leagueStandings.getLeagueTable, {
      sessionToken,
      now,
      leagueId,
    });

    const aliceRow = table.find((row) => row.playerId === aliceId);
    expect(aliceRow).toMatchObject({ wins: 1, losses: 0, rank: 1 });
  });

  it("returns Remaining opponents respecting double round-robin cap", async () => {
    const t = convexTest(schema, modules);

    const { sessionToken, leagueId, aliceId, bobId, carolId } = await t.run(
      async (ctx) => {
        const leagueId = await ctx.db.insert("leagues", {
          name: "Office",
          format: "doubleRoundRobin",
          status: "active",
        });
        const aliceId = await ctx.db.insert("players", {
          displayName: "Alice",
          nickname: "ace",
          avatar: "🎱",
        });
        const bobId = await ctx.db.insert("players", {
          displayName: "Bob",
          nickname: "break",
          avatar: "🎱",
        });
        const carolId = await ctx.db.insert("players", {
          displayName: "Carol",
          nickname: "cue",
          avatar: "🎱",
        });

        for (const playerId of [aliceId, bobId, carolId] as const) {
          await ctx.db.insert("leagueRosters", { leagueId, playerId });
        }

        const completedGame = (
          playerBId: typeof bobId,
          winnerId: typeof aliceId,
          completedAt: number,
        ) => ({
          leagueId,
          playerAId: aliceId,
          playerBId,
          breakerId: aliceId,
          breakMethod: "chosen" as const,
          phase: "completed" as const,
          activePlayerId: aliceId,
          pottedBalls: [],
          countsTowardPairing: true,
          isActive: false,
          outcomeKind: "win" as const,
          outcomeWinnerId: winnerId,
          completedAt,
          events: [],
        });

        await ctx.db.insert("games", completedGame(bobId, aliceId, 1));
        await ctx.db.insert("games", completedGame(bobId, bobId, 2));
        await ctx.db.insert("games", completedGame(carolId, aliceId, 3));

        await ctx.db.insert("sessions", {
          token: "viewer-token",
          tier: "viewer",
          expiresAt: Date.now() + 60_000,
        });

        return {
          sessionToken: "viewer-token",
          leagueId,
          aliceId,
          bobId,
          carolId,
        };
      },
    );

    const now = Date.now();
    const aliceOpponents = await t.query(
      api.leagueStandings.getRemainingOpponents,
      { sessionToken, now, leagueId, playerId: aliceId },
    );
    expect(aliceOpponents.map((player) => player._id)).toEqual([carolId]);

    const bobOpponents = await t.query(
      api.leagueStandings.getRemainingOpponents,
      { sessionToken, now, leagueId, playerId: bobId },
    );
    expect(bobOpponents.map((player) => player._id)).toEqual([carolId]);
  });
});
