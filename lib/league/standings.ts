import { countsForPairing } from "./pairing";
import type { LeagueTableRow, OfficialGameRecord, PlayerId } from "./types";

function loserId(
  record: OfficialGameRecord,
): PlayerId | null {
  if (record.outcome.kind !== "win" && record.outcome.kind !== "forfeit") {
    return null;
  }

  const winnerId = record.outcome.winnerId;
  if (winnerId === record.playerAId) {
    return record.playerBId;
  }
  if (winnerId === record.playerBId) {
    return record.playerAId;
  }

  return null;
}

export function winStreakForPlayer(
  playerId: PlayerId,
  records: OfficialGameRecord[],
): number {
  const official = records
    .filter(countsForPairing)
    .filter(
      (record) =>
        record.playerAId === playerId || record.playerBId === playerId,
    )
    .sort((a, b) => b.completedAt - a.completedAt);

  let streak = 0;
  for (const record of official) {
    if (
      record.outcome.kind !== "win" &&
      record.outcome.kind !== "forfeit"
    ) {
      break;
    }

    if (record.outcome.winnerId === playerId) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

export function buildLeagueTable(
  roster: PlayerId[],
  records: OfficialGameRecord[],
): LeagueTableRow[] {
  const wins = new Map<PlayerId, number>();
  const losses = new Map<PlayerId, number>();

  for (const playerId of roster) {
    wins.set(playerId, 0);
    losses.set(playerId, 0);
  }

  for (const record of records.filter(countsForPairing)) {
    if (record.outcome.kind !== "win" && record.outcome.kind !== "forfeit") {
      continue;
    }

    const winnerId = record.outcome.winnerId;
    const loser = loserId(record);
    if (!loser) {
      continue;
    }

    wins.set(winnerId, (wins.get(winnerId) ?? 0) + 1);
    losses.set(loser, (losses.get(loser) ?? 0) + 1);
  }

  const rows = roster.map((playerId) => ({
    playerId,
    wins: wins.get(playerId) ?? 0,
    losses: losses.get(playerId) ?? 0,
    winStreak: winStreakForPlayer(playerId, records),
    rank: 0,
  }));

  rows.sort((a, b) => {
    if (b.wins !== a.wins) {
      return b.wins - a.wins;
    }
    return a.playerId.localeCompare(b.playerId);
  });

  let rank = 0;
  let previousWins: number | null = null;
  for (const row of rows) {
    if (row.wins !== previousWins) {
      rank += 1;
      previousWins = row.wins;
    }
    row.rank = rank;
  }

  return rows;
}
