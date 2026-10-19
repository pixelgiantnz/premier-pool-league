import { gamesRequiredPerPairing, type LeagueFormat } from "./format";
import type { OfficialGameRecord, PlayerId } from "./types";

export function countsForPairing(record: OfficialGameRecord): boolean {
  if (!record.countsTowardPairing) {
    return false;
  }

  return record.outcome.kind === "win" || record.outcome.kind === "forfeit";
}

export function officialGamesBetween(
  records: OfficialGameRecord[],
  playerAId: PlayerId,
  playerBId: PlayerId,
): OfficialGameRecord[] {
  return records.filter(
    (record) =>
      countsForPairing(record) &&
      ((record.playerAId === playerAId && record.playerBId === playerBId) ||
        (record.playerAId === playerBId && record.playerBId === playerAId)),
  );
}

export function pairingSlotsUsed(
  records: OfficialGameRecord[],
  playerAId: PlayerId,
  playerBId: PlayerId,
  format: LeagueFormat,
): number {
  const required = gamesRequiredPerPairing(format);
  const used = officialGamesBetween(records, playerAId, playerBId).length;
  return Math.min(used, required);
}

export function hasRemainingPairingSlot(
  records: OfficialGameRecord[],
  playerAId: PlayerId,
  playerBId: PlayerId,
  format: LeagueFormat,
): boolean {
  const required = gamesRequiredPerPairing(format);
  return (
    officialGamesBetween(records, playerAId, playerBId).length < required
  );
}

export function remainingOpponents(
  roster: PlayerId[],
  playerId: PlayerId,
  format: LeagueFormat,
  records: OfficialGameRecord[],
): PlayerId[] {
  return roster
    .filter((opponentId) => opponentId !== playerId)
    .filter((opponentId) =>
      hasRemainingPairingSlot(records, playerId, opponentId, format),
    )
    .sort((a, b) => a.localeCompare(b));
}
