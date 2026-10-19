import type { GameEvent, GameOutcome } from "../game-engine";

export type PlayerId = string;

/** Snapshot of a completed Game for League module calculations. */
export interface OfficialGameRecord {
  gameId: string;
  leagueId: string;
  playerAId: PlayerId;
  playerBId: PlayerId;
  outcome: GameOutcome;
  countsTowardPairing: boolean;
  completedAt: number;
  events: GameEvent[];
}

export interface LeagueTableRow {
  playerId: PlayerId;
  wins: number;
  losses: number;
  winStreak: number;
  rank: number;
}

export interface PlayerStats {
  playerId: PlayerId;
  gamesPlayed: number;
  wins: number;
  losses: number;
  winStreak: number;
  fouls: number;
  misses: number;
  ballsPotted: number;
  favouriteBall: number | null;
}
