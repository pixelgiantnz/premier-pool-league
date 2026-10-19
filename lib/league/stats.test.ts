import { describe, expect, it } from "vitest";
import { buildPlayerStats } from "./stats";
import type { OfficialGameRecord } from "./types";

const LEAGUE = "league-1";
const ALICE = "alice";
const BOB = "bob";

function gameWithEvents(
  winnerId: string,
  completedAt: number,
  events: OfficialGameRecord["events"],
): OfficialGameRecord {
  return {
    gameId: String(completedAt),
    leagueId: LEAGUE,
    playerAId: ALICE,
    playerBId: BOB,
    outcome: { kind: "win", winnerId },
    countsTowardPairing: true,
    completedAt,
    events,
  };
}

describe("buildPlayerStats", () => {
  it("aggregates fouls, misses, and balls potted from Shot events", () => {
    const records = [
      gameWithEvents(ALICE, 1, [
        { seq: 1, kind: "break", playerId: ALICE },
        { seq: 2, kind: "shot", playerId: ALICE, shotKind: "pot", ball: 3 },
        { seq: 3, kind: "shot", playerId: ALICE, shotKind: "foul", ball: 8 },
        { seq: 4, kind: "shot", playerId: BOB, shotKind: "miss" },
        { seq: 5, kind: "shot", playerId: BOB, shotKind: "pot", ball: 10 },
        { seq: 6, kind: "shot", playerId: BOB, shotKind: "pot", ball: 10 },
      ]),
    ];

    const alice = buildPlayerStats(ALICE, records);
    const bob = buildPlayerStats(BOB, records);

    expect(alice).toMatchObject({
      gamesPlayed: 1,
      wins: 1,
      losses: 0,
      fouls: 1,
      misses: 0,
      ballsPotted: 1,
      favouriteBall: 3,
    });
    expect(bob).toMatchObject({
      gamesPlayed: 1,
      wins: 0,
      losses: 1,
      fouls: 0,
      misses: 1,
      ballsPotted: 2,
      favouriteBall: 10,
    });
  });
});
