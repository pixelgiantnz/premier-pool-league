import { describe, expect, it } from "vitest";
import { buildLeagueTable } from "./standings";
import type { OfficialGameRecord } from "./types";

const LEAGUE = "league-1";
const ALICE = "alice";
const BOB = "bob";
const CAROL = "carol";

function win(
  playerAId: string,
  playerBId: string,
  winnerId: string,
  completedAt: number,
): OfficialGameRecord {
  return {
    gameId: `${completedAt}`,
    leagueId: LEAGUE,
    playerAId,
    playerBId,
    outcome: { kind: "win", winnerId },
    countsTowardPairing: true,
    completedAt,
    events: [],
  };
}

function forfeit(
  playerAId: string,
  playerBId: string,
  winnerId: string,
  completedAt: number,
): OfficialGameRecord {
  return {
    gameId: `forfeit-${completedAt}`,
    leagueId: LEAGUE,
    playerAId,
    playerBId,
    outcome: { kind: "forfeit", winnerId },
    countsTowardPairing: true,
    completedAt,
    events: [],
  };
}

describe("buildLeagueTable", () => {
  it("ranks Players by win count", () => {
    const roster = [ALICE, BOB, CAROL];
    const records = [
      win(ALICE, BOB, ALICE, 1),
      win(ALICE, CAROL, CAROL, 2),
      win(BOB, CAROL, BOB, 3),
    ];

    const table = buildLeagueTable(roster, records);

    expect(table.every((row) => row.wins === 1 && row.losses === 1 && row.rank === 1)).toBe(
      true,
    );
    expect(table.map((row) => row.playerId)).toEqual([ALICE, BOB, CAROL]);
  });

  it("counts Forfeit outcomes toward W/L like a Win", () => {
    const roster = [ALICE, BOB];
    const records = [forfeit(ALICE, BOB, BOB, 1)];

    const table = buildLeagueTable(roster, records);
    expect(table).toEqual([
      { playerId: BOB, wins: 1, losses: 0, winStreak: 1, rank: 1 },
      { playerId: ALICE, wins: 0, losses: 1, winStreak: 0, rank: 2 },
    ]);
  });

  it("ignores Cancelled Games for standings", () => {
    const roster = [ALICE, BOB];
    const records: OfficialGameRecord[] = [
      {
        gameId: "c1",
        leagueId: LEAGUE,
        playerAId: ALICE,
        playerBId: BOB,
        outcome: { kind: "cancel" },
        countsTowardPairing: false,
        completedAt: 1,
        events: [],
      },
    ];

    const table = buildLeagueTable(roster, records);
    expect(table).toEqual([
      { playerId: ALICE, wins: 0, losses: 0, winStreak: 0, rank: 1 },
      { playerId: BOB, wins: 0, losses: 0, winStreak: 0, rank: 1 },
    ]);
  });

  it("computes win streak from most recent official Games", () => {
    const roster = [ALICE, BOB];
    const records = [
      win(ALICE, BOB, ALICE, 1),
      win(BOB, ALICE, BOB, 2),
      win(ALICE, BOB, ALICE, 3),
    ];

    const table = buildLeagueTable(roster, records);
    const alice = table.find((row) => row.playerId === ALICE);
    expect(alice?.winStreak).toBe(1);
    const bob = table.find((row) => row.playerId === BOB);
    expect(bob?.winStreak).toBe(0);
  });
});
