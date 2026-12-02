import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

describe("getLeagueSummary", () => {
  it("returns the League summary to a Viewer", async () => {
    const t = convexTest(schema, modules);

    const leagueId = await t.run(async (ctx) => {
      await ctx.db.insert("sessions", {
        token: "viewer-token",
        tier: "viewer",
        expiresAt: Date.now() + 60_000,
      });
      return ctx.db.insert("leagues", {
        name: "Office",
        format: "doubleRoundRobin",
        status: "active",
      });
    });

    const summary = await t.query(api.leagues.getLeagueSummary, {
      sessionToken: "viewer-token",
      now: Date.now(),
      leagueId,
    });

    expect(summary).toEqual({
      _id: leagueId,
      name: "Office",
      format: "doubleRoundRobin",
      status: "active",
    });
  });

  it.each([
    { name: "an expired session", token: "expired-token" },
    { name: "an unknown session", token: "missing-token" },
  ])("rejects $name", async ({ token }) => {
    const t = convexTest(schema, modules);

    const leagueId = await t.run(async (ctx) => {
      await ctx.db.insert("sessions", {
        token: "expired-token",
        tier: "viewer",
        expiresAt: Date.now() - 1,
      });
      return ctx.db.insert("leagues", {
        name: "Office",
        format: "singleRoundRobin",
        status: "active",
      });
    });

    await expect(
      t.query(api.leagues.getLeagueSummary, {
        sessionToken: token,
        now: Date.now(),
        leagueId,
      }),
    ).rejects.toMatchObject({ data: "Viewer session required" });
  });
});
