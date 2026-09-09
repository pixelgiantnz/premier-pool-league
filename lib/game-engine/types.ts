export type PlayerId = string;

export type BreakMethod = "chosen" | "lag";

export type BallGroup = "solids" | "stripes";

export type PocketId =
  | "topLeft"
  | "topMiddle"
  | "topRight"
  | "bottomLeft"
  | "bottomMiddle"
  | "bottomRight";

export type ShotKind = "pot" | "miss" | "foul";

export type GameEventKind = "break" | "turn" | "shot";

export interface GameEvent {
  seq: number;
  kind: GameEventKind;
  playerId: PlayerId;
  shotKind?: ShotKind;
  ball?: number;
  pocket?: PocketId;
}

export type GamePhase =
  | "break"
  | "open"
  | "assigned"
  | "pendingWin"
  | "completed";

export type GameOutcome =
  | { kind: "win"; winnerId: PlayerId }
  | { kind: "forfeit"; winnerId: PlayerId }
  | { kind: "cancel" };

export interface GameState {
  leagueId: string;
  playerAId: PlayerId;
  playerBId: PlayerId;
  breakerId: PlayerId;
  breakMethod: BreakMethod;
  phase: GamePhase;
  activePlayerId: PlayerId;
  assignments: Partial<Record<PlayerId, BallGroup>>;
  pottedBalls: number[];
  calledEight: { playerId: PlayerId; pocket: PocketId } | null;
  pendingWin: { winnerId: PlayerId } | null;
  outcome: GameOutcome | null;
  countsTowardPairing: boolean;
  events: GameEvent[];
}

export interface StartGameParams {
  leagueId: string;
  playerAId: PlayerId;
  playerBId: PlayerId;
  breakerId: PlayerId;
  breakMethod: BreakMethod;
}

export interface RecordShotParams {
  kind: ShotKind;
  /** Ball involved (required for pot; optional for foul). */
  ball?: number;
  /** Target pocket when potting the eight-ball after a call. */
  pocket?: PocketId;
}
