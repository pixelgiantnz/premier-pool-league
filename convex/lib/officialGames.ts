import type { GameOutcome } from "../../lib/game-engine";
import type { OfficialGameRecord } from "../../lib/league";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { eventsFromDoc } from "./gamePersistence";

type GameDoc = Doc<"games">;

function outcomeFromDoc(doc: GameDoc): GameOutcome | null {
  if (doc.outcomeKind === "win" || doc.outcomeKind === "forfeit") {
    if (doc.outcomeWinnerId) {
      return { kind: doc.outcomeKind, winnerId: doc.outcomeWinnerId };
    }
    return null;
  }

  if (doc.outcomeKind === "cancel") {
    return { kind: "cancel" };
  }

  return null;
}

export function gameDocToOfficialRecord(doc: GameDoc): OfficialGameRecord | null {
  const outcome = outcomeFromDoc(doc);
  if (!outcome || doc.phase !== "completed") {
    return null;
  }

  return {
    gameId: doc._id,
    leagueId: doc.leagueId,
    playerAId: doc.playerAId,
    playerBId: doc.playerBId,
    outcome,
    countsTowardPairing: doc.countsTowardPairing,
    completedAt: doc.completedAt ?? doc._creationTime,
    events: eventsFromDoc(doc),
  };
}

export async function loadOfficialGamesForLeague(
  ctx: QueryCtx | MutationCtx,
  leagueId: Id<"leagues">,
): Promise<OfficialGameRecord[]> {
  const games = await ctx.db
    .query("games")
    .withIndex("by_league", (q) => q.eq("leagueId", leagueId))
    .collect();

  return games
    .map((doc) => gameDocToOfficialRecord(doc))
    .filter((record): record is OfficialGameRecord => record !== null);
}
