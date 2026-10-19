import {
  getActivePlayer,
  isGameLocked,
  remainingBalls,
  type GameEvent,
  type GameState,
} from "../../lib/game-engine";
import type { Doc, Id } from "../_generated/dataModel";

type GameDoc = Doc<"games">;

export function eventsFromDoc(doc: GameDoc): GameEvent[] {
  if (!doc.events) {
    return [];
  }

  return doc.events.map((event) => ({
    seq: event.seq,
    kind: event.kind,
    playerId: event.playerId,
    shotKind: event.shotKind,
    ball: event.ball,
    pocket: event.pocket,
  }));
}

function eventsToDoc(events: GameEvent[]): GameDoc["events"] {
  return events.map((event) => ({
    seq: event.seq,
    kind: event.kind,
    playerId: event.playerId as Id<"players">,
    shotKind: event.shotKind,
    ball: event.ball,
    pocket: event.pocket,
  }));
}

export function gameDocToState(doc: GameDoc): GameState {
  const assignments: GameState["assignments"] = {};
  if (doc.playerAGroup) {
    assignments[doc.playerAId] = doc.playerAGroup;
  }
  if (doc.playerBGroup) {
    assignments[doc.playerBId] = doc.playerBGroup;
  }

  let outcome: GameState["outcome"] = null;
  if (doc.outcomeKind === "win" || doc.outcomeKind === "forfeit") {
    if (doc.outcomeWinnerId) {
      outcome = { kind: doc.outcomeKind, winnerId: doc.outcomeWinnerId };
    }
  } else if (doc.outcomeKind === "cancel") {
    outcome = { kind: "cancel" };
  }

  return {
    leagueId: doc.leagueId,
    playerAId: doc.playerAId,
    playerBId: doc.playerBId,
    breakerId: doc.breakerId,
    breakMethod: doc.breakMethod,
    phase: doc.phase,
    activePlayerId: doc.activePlayerId,
    assignments,
    pottedBalls: [...doc.pottedBalls],
    calledEight:
      doc.calledEightPlayerId && doc.calledEightPocket
        ? {
            playerId: doc.calledEightPlayerId,
            pocket: doc.calledEightPocket,
          }
        : null,
    pendingWin: doc.pendingWinnerId
      ? { winnerId: doc.pendingWinnerId }
      : null,
    outcome,
    countsTowardPairing: doc.countsTowardPairing,
    events: eventsFromDoc(doc),
  };
}

export function gameStateToPatch(
  state: GameState,
  options?: { completedAt?: number },
) {
  return {
    phase: state.phase,
    activePlayerId: state.activePlayerId as Id<"players">,
    playerAGroup: state.assignments[state.playerAId],
    playerBGroup: state.assignments[state.playerBId],
    pottedBalls: state.pottedBalls,
    calledEightPlayerId: state.calledEight
      ? (state.calledEight.playerId as Id<"players">)
      : undefined,
    calledEightPocket: state.calledEight?.pocket,
    pendingWinnerId: state.pendingWin
      ? (state.pendingWin.winnerId as Id<"players">)
      : undefined,
    outcomeKind: state.outcome?.kind,
    outcomeWinnerId:
      state.outcome?.kind === "win" || state.outcome?.kind === "forfeit"
        ? (state.outcome.winnerId as Id<"players">)
        : undefined,
    countsTowardPairing: state.countsTowardPairing,
    isActive: state.phase !== "completed",
    events: eventsToDoc(state.events),
    completedAt:
      state.phase === "completed" ? options?.completedAt : undefined,
  };
}

export function publicGameView(doc: GameDoc, state: GameState) {
  return {
    _id: doc._id,
    leagueId: doc.leagueId,
    playerAId: doc.playerAId,
    playerBId: doc.playerBId,
    breakerId: doc.breakerId,
    breakMethod: doc.breakMethod,
    phase: state.phase,
    activePlayerId: getActivePlayer(state),
    assignments: state.assignments,
    pottedBalls: state.pottedBalls,
    calledEight: state.calledEight,
    pendingWin: state.pendingWin,
    outcome: state.outcome,
    countsTowardPairing: state.countsTowardPairing,
    events: state.events,
    isLocked: isGameLocked(state),
    remainingBalls: remainingBalls(state),
  };
}

export async function loadGameOrThrow(
  ctx: { db: { get: (id: Id<"games">) => Promise<GameDoc | null> } },
  gameId: Id<"games">,
) {
  const doc = await ctx.db.get(gameId);
  if (!doc) {
    throw new Error("Game not found");
  }
  return { doc, state: gameDocToState(doc) };
}
