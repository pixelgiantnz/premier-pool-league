import { countsForPairing } from "./pairing";
import { winStreakForPlayer } from "./standings";
import type { OfficialGameRecord, PlayerId, PlayerStats } from "./types";

function playerParticipated(record: OfficialGameRecord, playerId: PlayerId) {
  return record.playerAId === playerId || record.playerBId === playerId;
}

function countPotsByPlayer(
  playerId: PlayerId,
  records: OfficialGameRecord[],
): Map<number, number> {
  const counts = new Map<number, number>();

  for (const record of records) {
    if (!playerParticipated(record, playerId)) {
      continue;
    }

    for (const event of record.events) {
      if (
        event.kind === "shot" &&
        event.shotKind === "pot" &&
        event.playerId === playerId &&
        event.ball !== undefined
      ) {
        counts.set(event.ball, (counts.get(event.ball) ?? 0) + 1);
      }
    }
  }

  return counts;
}

function favouriteBall(counts: Map<number, number>): number | null {
  let bestBall: number | null = null;
  let bestCount = 0;

  for (const [ball, count] of counts) {
    if (count > bestCount) {
      bestBall = ball;
      bestCount = count;
    }
  }

  return bestBall;
}

export function buildPlayerStats(
  playerId: PlayerId,
  records: OfficialGameRecord[],
): PlayerStats {
  const official = records.filter(
    (record) => countsForPairing(record) && playerParticipated(record, playerId),
  );

  let wins = 0;
  let losses = 0;
  let fouls = 0;
  let misses = 0;
  let ballsPotted = 0;

  for (const record of official) {
    if (
      record.outcome.kind === "win" ||
      record.outcome.kind === "forfeit"
    ) {
      if (record.outcome.winnerId === playerId) {
        wins += 1;
      } else {
        losses += 1;
      }
    }

    for (const event of record.events) {
      if (event.kind !== "shot" || event.playerId !== playerId) {
        continue;
      }

      if (event.shotKind === "foul") {
        fouls += 1;
      } else if (event.shotKind === "miss") {
        misses += 1;
      } else if (event.shotKind === "pot") {
        ballsPotted += 1;
      }
    }
  }

  const potCounts = countPotsByPlayer(playerId, records);

  return {
    playerId,
    gamesPlayed: official.length,
    wins,
    losses,
    winStreak: winStreakForPlayer(playerId, records),
    fouls,
    misses,
    ballsPotted,
    favouriteBall: favouriteBall(potCounts),
  };
}
