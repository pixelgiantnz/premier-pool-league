"use client";

import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { leagueFormatLabel } from "../../lib/league/format";
import { useLiveQuery } from "@/components/live-session";

export function LiveLeagueView({ leagueId }: { leagueId: Id<"leagues"> }) {
  const league = useLiveQuery(api.leagues.getLeagueSummary, { leagueId });
  const table = useLiveQuery(api.leagueStandings.getLeagueTable, { leagueId });
  const playerStats = useLiveQuery(api.leagueStandings.getLeaguePlayerStats, {
    leagueId,
  });
  const activeGame = useLiveQuery(api.games.getActiveGameForLeague, {
    leagueId,
  });

  if (!league || !table || !playerStats || activeGame === undefined) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-10" aria-busy>
        <div className="h-8 w-64 animate-pulse rounded bg-white/10" />
        <div className="mt-8 h-64 animate-pulse rounded-3xl bg-white/5" />
      </main>
    );
  }

  const nameById = new Map<string, string>(
    table.map((row) => [row.playerId, row.displayName]),
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold">{league.name}</h1>
      <p className="mt-2 text-white/65">
        {leagueFormatLabel(league.format)} ·{" "}
        {league.status === "active" ? "Active League" : "Past League"}
      </p>

      {activeGame && (
        <section className="mt-8 rounded-3xl border border-[var(--accent)]/40 bg-[var(--surface)] p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--accent)]">
            Live now
          </p>
          <p className="mt-2 text-xl font-semibold">
            {nameById.get(activeGame.playerAId)} vs{" "}
            {nameById.get(activeGame.playerBId)}
          </p>
          <p className="mt-1 text-sm text-white/60">
            {activeGame.activePlayerId &&
              `At the table: ${nameById.get(activeGame.activePlayerId)} · `}
            {activeGame.pottedBalls.length} balls potted
          </p>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">League Table</h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="py-2 pr-4">#</th>
              <th className="py-2 pr-4">Player</th>
              <th className="py-2 pr-4">W/L</th>
              <th className="py-2">Streak</th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row.playerId} className="border-t border-white/10">
                <td className="py-3 pr-4">{row.rank}</td>
                <td className="py-3 pr-4">
                  <span aria-hidden className="mr-2">
                    {row.avatar}
                  </span>
                  {row.displayName}{" "}
                  <span className="text-white/50">{row.nickname}</span>
                </td>
                <td className="py-3 pr-4">
                  {row.wins}/{row.losses}
                </td>
                <td className="py-3">{row.winStreak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold">Player stats</h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="py-2 pr-4">Player</th>
              <th className="py-2 pr-4">Played</th>
              <th className="py-2 pr-4">Potted</th>
              <th className="py-2 pr-4">Fouls</th>
              <th className="py-2 pr-4">Misses</th>
              <th className="py-2">Favourite ball</th>
            </tr>
          </thead>
          <tbody>
            {playerStats.map((row) => (
              <tr key={row.playerId} className="border-t border-white/10">
                <td className="py-3 pr-4">{row.displayName}</td>
                <td className="py-3 pr-4">{row.gamesPlayed}</td>
                <td className="py-3 pr-4">{row.ballsPotted}</td>
                <td className="py-3 pr-4">{row.fouls}</td>
                <td className="py-3 pr-4">{row.misses}</td>
                <td className="py-3">{row.favouriteBall ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
