import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { assertNoActiveGame } from "./lib/gameHelpers";

const modules = import.meta.glob("./**/*.ts");

describe("games API", () => {
  it("assertNoActiveGame rejects when a game is already active", async () => {
    const t = convexTest(schema, modules);

    await t.run(async (ctx) => {
      const leagueId = await ctx.db.insert("leagues", {
        name: "Test League",
        format: "singleRoundRobin",
        status: "active",
      });
      const playerAId = await ctx.db.insert("players", {
        displayName: "Alice",
        nickname: "ace",
        avatar: "🎱",
      });
      const playerBId = await ctx.db.insert("players", {
        displayName: "Bob",
        nickname: "break",
        avatar: "🎱",
      });

      await ctx.db.insert("games", {
        leagueId,
        playerAId,
        playerBId,
        breakerId: playerAId,
        breakMethod: "chosen",
        phase: "break",
        activePlayerId: playerAId,
        pottedBalls: [],
        countsTowardPairing: false,
        isActive: true,
        events: [{ seq: 1, kind: "break", playerId: playerAId }],
      });

      await expect(assertNoActiveGame(ctx)).rejects.toThrow(
        /already in progress/,
      );
    });
  });

  it("startGame rejects a second active game", async () => {
    const t = convexTest(schema, modules);

    const { sessionToken, leagueId, playerAId, playerBId } = await t.run(
      async (ctx) => {
        const leagueId = await ctx.db.insert("leagues", {
          name: "Test League",
          format: "singleRoundRobin",
          status: "active",
        });
        const playerAId = await ctx.db.insert("players", {
          displayName: "Alice",
          nickname: "ace",
          avatar: "🎱",
        });
        const playerBId = await ctx.db.insert("players", {
          displayName: "Bob",
          nickname: "break",
          avatar: "🎱",
        });

        for (const playerId of [playerAId, playerBId] as const) {
          await ctx.db.insert("leagueRosters", { leagueId, playerId });
        }

        await ctx.db.insert("sessions", {
          token: "kiosk-token",
          tier: "kiosk",
          expiresAt: Date.now() + 60_000,
        });

        return { sessionToken: "kiosk-token", leagueId, playerAId, playerBId };
      },
    );

    await t.mutation(api.games.startGame, {
      sessionToken,
      leagueId,
      playerAId,
      playerBId,
      breakerId: playerAId,
      breakMethod: "chosen",
    });

    await expect(
      t.mutation(api.games.startGame, {
        sessionToken,
        leagueId,
        playerAId,
        playerBId,
        breakerId: playerBId,
        breakMethod: "lag",
      }),
    ).rejects.toThrow(/already in progress/);
  });

  const pairingCapScenarios: Array<{
    name: string;
    format: "singleRoundRobin" | "doubleRoundRobin";
    priorOutcomes: Array<"win" | "forfeit" | "cancel">;
    allowed: boolean;
  }> = [
    {
      name: "single round-robin rejects after a Win",
      format: "singleRoundRobin",
      priorOutcomes: ["win"],
      allowed: false,
    },
    {
      name: "single round-robin rejects after a Forfeit",
      format: "singleRoundRobin",
      priorOutcomes: ["forfeit"],
      allowed: false,
    },
    {
      name: "single round-robin allows after a Cancel",
      format: "singleRoundRobin",
      priorOutcomes: ["cancel"],
      allowed: true,
    },
    {
      name: "double round-robin allows after one Win",
      format: "doubleRoundRobin",
      priorOutcomes: ["win"],
      allowed: true,
    },
    {
      name: "double round-robin rejects after two Games",
      format: "doubleRoundRobin",
      priorOutcomes: ["win", "forfeit"],
      allowed: false,
    },
  ];

  it.each(pairingCapScenarios)(
    "startGame $name",
    async ({ format, priorOutcomes, allowed }) => {
      const t = convexTest(schema, modules);

      const { sessionToken, leagueId, playerAId, playerBId } = await t.run(
        async (ctx) => {
          const leagueId = await ctx.db.insert("leagues", {
            name: "Test League",
            format,
            status: "active",
          });
          const playerAId = await ctx.db.insert("players", {
            displayName: "Alice",
            nickname: "ace",
            avatar: "🎱",
          });
          const playerBId = await ctx.db.insert("players", {
            displayName: "Bob",
            nickname: "break",
            avatar: "🎱",
          });

          for (const playerId of [playerAId, playerBId] as const) {
            await ctx.db.insert("leagueRosters", { leagueId, playerId });
          }

          for (const [index, outcomeKind] of priorOutcomes.entries()) {
            await ctx.db.insert("games", {
              leagueId,
              playerAId,
              playerBId,
              breakerId: playerAId,
              breakMethod: "chosen",
              phase: "completed",
              activePlayerId: playerAId,
              pottedBalls: [],
              countsTowardPairing: outcomeKind !== "cancel",
              isActive: false,
              outcomeKind,
              outcomeWinnerId: outcomeKind === "cancel" ? undefined : playerAId,
              completedAt: index + 1,
              events: [],
            });
          }

          await ctx.db.insert("sessions", {
            token: "kiosk-token",
            tier: "kiosk",
            expiresAt: Date.now() + 60_000,
          });

          return { sessionToken: "kiosk-token", leagueId, playerAId, playerBId };
        },
      );

      const start = t.mutation(api.games.startGame, {
        sessionToken,
        leagueId,
        playerAId: playerBId,
        playerBId: playerAId,
        breakerId: playerBId,
        breakMethod: "chosen",
      });

      if (allowed) {
        await expect(start).resolves.toMatchObject({ phase: "break" });
      } else {
        await expect(start).rejects.toThrow(/Pairing cap reached/);
      }
    },
  );
});
