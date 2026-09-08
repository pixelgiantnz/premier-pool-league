import { describe, expect, it } from "vitest";
import {
  callEightBall,
  cancelGame,
  confirmWin,
  forfeitGame,
  getActivePlayer,
  getAssignedGroup,
  isGameLocked,
  recordShot,
  remainingBalls,
  startGame,
} from "./engine";
import type { GameState } from "./types";

const LEAGUE = "league-1";
const ALICE = "player-alice";
const BOB = "player-bob";

function newGame(breakerId: string = ALICE) {
  return startGame({
    leagueId: LEAGUE,
    playerAId: ALICE,
    playerBId: BOB,
    breakerId,
    breakMethod: "chosen",
  });
}

/** End break with a miss; non-breaker is at the table in open play. */
function finishBreak(state: GameState): GameState {
  return recordShot(state, { kind: "miss" });
}

/** Open table with Alice on solids after Bob missed in open play. */
function assignSolidsToAlice(state: GameState): GameState {
  let s = finishBreak(state);
  s = recordShot(s, { kind: "miss" });
  s = recordShot(s, { kind: "pot", ball: 3 });
  return s;
}

describe("startGame", () => {
  it("sets breaker as active Player", () => {
    const game = newGame(ALICE);
    expect(getActivePlayer(game)).toBe(ALICE);
    expect(game.phase).toBe("break");
    expect(game.breakMethod).toBe("chosen");
  });

  it("rejects invalid breaker", () => {
    expect(() =>
      startGame({
        leagueId: LEAGUE,
        playerAId: ALICE,
        playerBId: BOB,
        breakerId: "stranger",
        breakMethod: "lag",
      }),
    ).toThrow(/Breaker must be one of the Game Players/);
  });
});

describe("Turn order", () => {
  const turnScenarios: Array<{
    name: string;
    setup: (game: GameState) => GameState;
    shot: Parameters<typeof recordShot>[1];
    expectedActive: string;
  }> = [
    {
      name: "miss on break passes Turn and leaves open table",
      setup: (g) => g,
      shot: { kind: "miss" },
      expectedActive: BOB,
    },
    {
      name: "foul on break passes Turn",
      setup: (g) => g,
      shot: { kind: "foul" },
      expectedActive: BOB,
    },
    {
      name: "pot on break keeps Turn with breaker",
      setup: (g) => g,
      shot: { kind: "pot", ball: 2 },
      expectedActive: ALICE,
    },
    {
      name: "miss after assignment passes Turn",
      setup: assignSolidsToAlice,
      shot: { kind: "miss" },
      expectedActive: BOB,
    },
    {
      name: "foul after assignment passes Turn",
      setup: assignSolidsToAlice,
      shot: { kind: "foul" },
      expectedActive: BOB,
    },
    {
      name: "pot own Assigned ball continues Turn",
      setup: assignSolidsToAlice,
      shot: { kind: "pot", ball: 5 },
      expectedActive: ALICE,
    },
    {
      name: "pot opponent Assigned ball passes Turn",
      setup: assignSolidsToAlice,
      shot: { kind: "pot", ball: 10 },
      expectedActive: BOB,
    },
  ];

  it.each(turnScenarios)("$name", ({ setup, shot, expectedActive }) => {
    const game = setup(newGame());
    const next = recordShot(game, shot);
    expect(getActivePlayer(next)).toBe(expectedActive);
  });
});

describe("Assigned balls", () => {
  it("assigns groups on first legal pot after Break", () => {
    const game = assignSolidsToAlice(newGame());
    expect(getAssignedGroup(game, ALICE)).toBe("solids");
    expect(getAssignedGroup(game, BOB)).toBe("stripes");
    expect(game.phase).toBe("assigned");
  });

  it("potting eight on break loses Game", () => {
    const game = recordShot(newGame(), { kind: "pot", ball: 8 });
    expect(game.phase).toBe("completed");
    expect(game.outcome).toEqual({ kind: "win", winnerId: BOB });
    expect(game.countsTowardPairing).toBe(true);
  });
});

describe("Eight-ball call and win", () => {
  function gameReadyForEight(): GameState {
    let game = assignSolidsToAlice(newGame());
    for (const ball of [1, 2, 4, 5, 6, 7]) {
      game = recordShot(game, { kind: "pot", ball });
    }
    return game;
  }

  it("requires eight-ball call before final pot", () => {
    const game = gameReadyForEight();
    const lost = recordShot(game, {
      kind: "pot",
      ball: 8,
      pocket: "bottomMiddle",
    });
    expect(lost.phase).toBe("completed");
    expect(lost.outcome).toEqual({ kind: "win", winnerId: BOB });
  });

  it("win after call, pot, and confirm", () => {
    let game = gameReadyForEight();
    game = callEightBall(game, ALICE, "bottomMiddle");
    game = recordShot(game, {
      kind: "pot",
      ball: 8,
      pocket: "bottomMiddle",
    });
    expect(game.phase).toBe("pendingWin");
    expect(isGameLocked(game)).toBe(true);
    game = confirmWin(game);
    expect(game.outcome).toEqual({ kind: "win", winnerId: ALICE });
    expect(game.countsTowardPairing).toBe(true);
    expect(isGameLocked(game)).toBe(false);
  });

  it("wrong pocket on eight-ball loses Game", () => {
    let game = gameReadyForEight();
    game = callEightBall(game, ALICE, "bottomMiddle");
    game = recordShot(game, {
      kind: "pot",
      ball: 8,
      pocket: "topLeft",
    });
    expect(game.outcome).toEqual({ kind: "win", winnerId: BOB });
  });
});

describe("Game outcomes", () => {
  it("Forfeit records nominated winner and counts toward Pairing", () => {
    const game = forfeitGame(newGame(), BOB);
    expect(game.outcome).toEqual({ kind: "forfeit", winnerId: BOB });
    expect(game.countsTowardPairing).toBe(true);
  });

  it("Cancel does not count toward Pairing", () => {
    const game = cancelGame(newGame());
    expect(game.outcome).toEqual({ kind: "cancel" });
    expect(game.countsTowardPairing).toBe(false);
  });
});

describe("remainingBalls", () => {
  it("tracks potted balls", () => {
    let game = newGame();
    expect(remainingBalls(game)).toHaveLength(15);
    game = recordShot(game, { kind: "pot", ball: 2 });
    expect(remainingBalls(game)).toHaveLength(14);
    expect(remainingBalls(game)).not.toContain(2);
  });
});
