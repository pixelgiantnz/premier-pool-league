import {
  ALL_BALLS,
  ballGroupForNumber,
  ballsForGroup,
  isValidBall,
  opponentGroup,
} from "./balls";
import { GameEngineError } from "./errors";
import type {
  BallGroup,
  BreakMethod,
  GameEvent,
  GameOutcome,
  GamePhase,
  GameState,
  PlayerId,
  PocketId,
  RecordShotParams,
  ShotKind,
  StartGameParams,
} from "./types";

function opponentId(state: GameState, playerId: PlayerId): PlayerId {
  if (playerId === state.playerAId) return state.playerBId;
  if (playerId === state.playerBId) return state.playerAId;
  throw new GameEngineError("Player is not in this Game");
}

function assertPlayerInGame(state: GameState, playerId: PlayerId) {
  if (playerId !== state.playerAId && playerId !== state.playerBId) {
    throw new GameEngineError("Player is not in this Game");
  }
}

function assertActive(state: GameState) {
  if (state.phase === "completed" || state.phase === "pendingWin") {
    throw new GameEngineError("Game is not accepting Shots");
  }
}

function assertActivePlayer(state: GameState, playerId: PlayerId) {
  if (state.activePlayerId !== playerId) {
    throw new GameEngineError("Not this Player's Turn");
  }
}

function groupsAssigned(state: GameState): boolean {
  return (
    state.assignments[state.playerAId] !== undefined &&
    state.assignments[state.playerBId] !== undefined
  );
}

function assignmentFor(
  state: GameState,
  playerId: PlayerId,
): BallGroup | null {
  return state.assignments[playerId] ?? null;
}

function hasClearedAssignedBalls(state: GameState, playerId: PlayerId): boolean {
  const group = assignmentFor(state, playerId);
  if (!group) return false;
  return ballsForGroup(group).every((ball) => state.pottedBalls.includes(ball));
}

function appendEvent(
  state: GameState,
  event: Omit<GameEvent, "seq">,
): GameState {
  return {
    ...state,
    events: [...state.events, { seq: state.events.length + 1, ...event }],
  };
}

function recordShotEvents(
  before: GameState,
  after: GameState,
  params: RecordShotParams,
): GameState {
  const shooter = before.activePlayerId;
  let next = appendEvent(after, {
    kind: "shot",
    playerId: shooter,
    shotKind: params.kind,
    ball: params.ball,
    pocket: params.pocket,
  });

  if (
    next.phase !== "completed" &&
    next.activePlayerId !== shooter
  ) {
    next = appendEvent(next, {
      kind: "turn",
      playerId: next.activePlayerId,
    });
  }

  return next;
}

function isShootingAtEight(state: GameState): boolean {
  return (
    groupsAssigned(state) &&
    hasClearedAssignedBalls(state, state.activePlayerId)
  );
}

function isLegalOpenTablePot(state: GameState, ball: number): boolean {
  if (state.phase !== "open" || groupsAssigned(state)) {
    return false;
  }

  const group = ballGroupForNumber(ball);
  return group === "solids" || group === "stripes";
}

function passTurn(state: GameState): GameState {
  return {
    ...state,
    activePlayerId: opponentId(state, state.activePlayerId),
    calledEight: null,
  };
}

function completeGame(
  state: GameState,
  outcome: GameOutcome,
  countsTowardPairing: boolean,
): GameState {
  return {
    ...state,
    phase: "completed",
    pendingWin: null,
    calledEight: null,
    outcome,
    countsTowardPairing,
  };
}

function completeLossOnEight(state: GameState, loserId: PlayerId): GameState {
  return completeGame(
    state,
    { kind: "win", winnerId: opponentId(state, loserId) },
    true,
  );
}

function assignGroupsFromPot(
  state: GameState,
  potterId: PlayerId,
  ball: number,
): GameState {
  const group = ballGroupForNumber(ball);
  if (group === "eight") {
    throw new GameEngineError("Eight-ball cannot assign groups");
  }

  return {
    ...state,
    phase: "assigned",
    assignments: {
      [potterId]: group,
      [opponentId(state, potterId)]: opponentGroup(group),
    },
  };
}

function afterBreakTurnEnds(state: GameState): GameState {
  if (state.phase !== "break") return state;
  return { ...state, phase: "open" };
}

function handlePot(state: GameState, ball: number, pocket?: PocketId): GameState {
  if (!isValidBall(ball)) {
    throw new GameEngineError("Invalid ball number");
  }
  if (state.pottedBalls.includes(ball)) {
    throw new GameEngineError("Ball is already potted");
  }

  const potterId = state.activePlayerId;
  const ballKind = ballGroupForNumber(ball);

  if (ballKind === "eight") {
    return handleEightBallPot(state, potterId, pocket);
  }

  let next: GameState = {
    ...state,
    pottedBalls: [...state.pottedBalls, ball],
  };

  if (next.phase === "break") {
    return next;
  }

  if (next.phase === "open" && !groupsAssigned(next)) {
    if (!isLegalOpenTablePot(state, ball)) {
      return passTurn(next);
    }

    next = assignGroupsFromPot(next, potterId, ball);
    const ownGroup = next.assignments[potterId];
    if (ownGroup && ballGroupForNumber(ball) === ownGroup) {
      return next;
    }
    return passTurn(next);
  }

  if (next.phase === "assigned" || groupsAssigned(next)) {
    const ownGroup = assignmentFor(next, potterId);
    if (!ownGroup) {
      throw new GameEngineError("Assigned balls are not set");
    }

    if (ballGroupForNumber(ball) === ownGroup) {
      return next;
    }

    return passTurn(next);
  }

  return next;
}

function handleEightBallPot(
  state: GameState,
  potterId: PlayerId,
  pocket?: PocketId,
): GameState {
  if (state.phase === "break" || (state.phase === "open" && !groupsAssigned(state))) {
    return completeLossOnEight(state, potterId);
  }

  if (!groupsAssigned(state)) {
    return completeLossOnEight(state, potterId);
  }

  if (!hasClearedAssignedBalls(state, potterId)) {
    return completeLossOnEight(state, potterId);
  }

  if (
    !state.calledEight ||
    state.calledEight.playerId !== potterId
  ) {
    return completeLossOnEight(state, potterId);
  }

  if (!pocket || pocket !== state.calledEight.pocket) {
    return completeLossOnEight(state, potterId);
  }

  return {
    ...state,
    pottedBalls: [...state.pottedBalls, 8],
    phase: "pendingWin",
    pendingWin: { winnerId: potterId },
    calledEight: null,
  };
}

export function startGame(params: StartGameParams): GameState {
  const { leagueId, playerAId, playerBId, breakerId, breakMethod } = params;

  if (playerAId === playerBId) {
    throw new GameEngineError("A Game requires two different Players");
  }

  if (breakerId !== playerAId && breakerId !== playerBId) {
    throw new GameEngineError("Breaker must be one of the Game Players");
  }

  return {
    leagueId,
    playerAId,
    playerBId,
    breakerId,
    breakMethod,
    phase: "break",
    activePlayerId: breakerId,
    assignments: {},
    pottedBalls: [],
    calledEight: null,
    pendingWin: null,
    outcome: null,
    countsTowardPairing: false,
    events: [{ seq: 1, kind: "break", playerId: breakerId }],
  };
}

export function getActivePlayer(state: GameState): PlayerId | null {
  if (state.phase === "completed") return null;
  return state.activePlayerId;
}

export function isGameLocked(state: GameState): boolean {
  return state.phase !== "completed";
}

export function remainingBalls(state: GameState): number[] {
  return ALL_BALLS.filter((ball) => !state.pottedBalls.includes(ball));
}

export function getAssignedGroup(
  state: GameState,
  playerId: PlayerId,
): BallGroup | null {
  assertPlayerInGame(state, playerId);
  return assignmentFor(state, playerId);
}

export function callEightBall(
  state: GameState,
  playerId: PlayerId,
  pocket: PocketId,
): GameState {
  assertActive(state);
  assertActivePlayer(state, playerId);

  if (!groupsAssigned(state)) {
    throw new GameEngineError("Assigned balls are not set yet");
  }

  if (!hasClearedAssignedBalls(state, playerId)) {
    throw new GameEngineError("Player has not cleared their Assigned balls");
  }

  return {
    ...state,
    calledEight: { playerId, pocket },
  };
}

export function recordShot(
  state: GameState,
  params: RecordShotParams,
): GameState {
  assertActive(state);

  let next: GameState;

  if (params.kind === "pot") {
    if (params.ball === undefined) {
      throw new GameEngineError("Ball is required for a pot");
    }

    next = handlePot(state, params.ball, params.pocket);
  } else {
    next = handleMissOrFoul(state, params);
  }

  return recordShotEvents(state, next, params);
}

function handleMissOrFoul(
  state: GameState,
  params: RecordShotParams,
): GameState {
  if (params.kind === "foul") {
    if (params.ball === 8 || isShootingAtEight(state)) {
      return completeLossOnEight(state, state.activePlayerId);
    }
  }

  let next = state;

  if (next.phase === "break") {
    next = afterBreakTurnEnds(next);
  }

  return passTurn(next);
}

export function confirmWin(state: GameState): GameState {
  if (state.phase !== "pendingWin" || !state.pendingWin) {
    throw new GameEngineError("No win to confirm");
  }

  return completeGame(
    state,
    { kind: "win", winnerId: state.pendingWin.winnerId },
    true,
  );
}

export function forfeitGame(state: GameState, winnerId: PlayerId): GameState {
  if (state.phase === "completed") {
    throw new GameEngineError("Game is already completed");
  }

  assertPlayerInGame(state, winnerId);

  return completeGame(state, { kind: "forfeit", winnerId }, true);
}

export function cancelGame(state: GameState): GameState {
  if (state.phase === "completed") {
    throw new GameEngineError("Game is already completed");
  }

  return completeGame(state, { kind: "cancel" }, false);
}

export type { BreakMethod, GameEvent, GameOutcome, GamePhase, GameState, PocketId, ShotKind };
