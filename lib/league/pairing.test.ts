import { describe, expect, it } from "vitest";
import type { LeagueFormat } from "./format";
import {
  officialGamesBetween,
  pairingSlotsUsed,
  remainingOpponents,
} from "./pairing";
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
  gameId = `${playerAId}-${playerBId}-${completedAt}`,
): OfficialGameRecord {
  return {
    gameId,
    leagueId: LEAGUE,
    playerAId,
    playerBId,
    outcome: { kind: "win", winnerId },
    countsTowardPairing: true,
    completedAt,
    events: [],
  };
}

function cancel(
  playerAId: string,
  playerBId: string,
  completedAt: number,
): OfficialGameRecord {
  return {
    gameId: `cancel-${completedAt}`,
    leagueId: LEAGUE,
    playerAId,
    playerBId,
    outcome: { kind: "cancel" },
    countsTowardPairing: false,
    completedAt,
    events: [],
  };
}

describe("pairingSlotsUsed", () => {
  const scenarios: Array<{
    name: string;
    format: LeagueFormat;
    records: OfficialGameRecord[];
    playerA: string;
    playerB: string;
    expected: number;
  }> = [
    {
      name: "no Games played",
      format: "singleRoundRobin",
      records: [],
      playerA: ALICE,
      playerB: BOB,
      expected: 0,
    },
    {
      name: "one official Win counts toward cap",
      format: "singleRoundRobin",
      records: [win(ALICE, BOB, ALICE, 1)],
      playerA: ALICE,
      playerB: BOB,
      expected: 1,
    },
    {
      name: "Cancel does not consume Pairing slot",
      format: "singleRoundRobin",
      records: [cancel(ALICE, BOB, 1)],
      playerA: ALICE,
      playerB: BOB,
      expected: 0,
    },
    {
      name: "double round-robin counts two official Games",
      format: "doubleRoundRobin",
      records: [win(ALICE, BOB, ALICE, 1), win(BOB, ALICE, BOB, 2)],
      playerA: ALICE,
      playerB: BOB,
      expected: 2,
    },
  ];

  it.each(scenarios)("$name", ({ format, records, playerA, playerB, expected }) => {
    expect(pairingSlotsUsed(records, playerA, playerB, format)).toBe(expected);
  });
});

describe("remainingOpponents", () => {
  it("returns roster Players with Remaining Pairing slots", () => {
    const roster = [ALICE, BOB, CAROL];
    const records = [win(ALICE, BOB, ALICE, 1)];

    expect(remainingOpponents(roster, ALICE, "singleRoundRobin", records)).toEqual(
      [CAROL],
    );
    expect(remainingOpponents(roster, BOB, "singleRoundRobin", records)).toEqual(
      [CAROL],
    );
    expect(remainingOpponents(roster, CAROL, "singleRoundRobin", records)).toEqual(
      [ALICE, BOB],
    );
  });

  it("excludes self and Players at Pairing cap", () => {
    const roster = [ALICE, BOB];
    const records = [win(ALICE, BOB, ALICE, 1)];

    expect(remainingOpponents(roster, ALICE, "singleRoundRobin", records)).toEqual(
      [],
    );
    expect(remainingOpponents(roster, BOB, "singleRoundRobin", records)).toEqual(
      [],
    );
  });
});

describe("officialGamesBetween", () => {
  it("includes both orientations of a Pairing", () => {
    const records = [win(BOB, ALICE, BOB, 1)];
    expect(officialGamesBetween(records, ALICE, BOB)).toHaveLength(1);
  });
});
