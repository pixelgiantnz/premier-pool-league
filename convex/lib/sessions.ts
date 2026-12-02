import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import {
  SESSION_REQUIRED_ERRORS,
  tierAllowsLeagueRead,
  tierAllowsMasterAdminActions,
  tierAllowsKioskRecord,
  type AccessTier,
} from "../../lib/auth/tiers";

type DbCtx = QueryCtx | MutationCtx;

export async function getSessionByToken(
  ctx: DbCtx,
  token: string,
  now: number,
) {
  const session = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();

  if (!session || session.expiresAt < now) {
    return null;
  }

  return session;
}

export async function requireMasterAdminSession(
  ctx: DbCtx,
  token: string,
  now: number,
) {
  const session = await getSessionByToken(ctx, token, now);
  if (
    !session ||
    !tierAllowsMasterAdminActions(session.tier as AccessTier)
  ) {
    throw new ConvexError(SESSION_REQUIRED_ERRORS.masterAdmin);
  }
  return session;
}

export async function requireKioskSession(
  ctx: DbCtx,
  token: string,
  now: number,
) {
  const session = await getSessionByToken(ctx, token, now);
  if (!session || !tierAllowsKioskRecord(session.tier as AccessTier)) {
    throw new ConvexError(SESSION_REQUIRED_ERRORS.kiosk);
  }
  return session;
}

export async function requireLeagueReadSession(
  ctx: DbCtx,
  token: string,
  now: number,
) {
  const session = await getSessionByToken(ctx, token, now);
  if (!session || !tierAllowsLeagueRead(session.tier as AccessTier)) {
    throw new ConvexError(SESSION_REQUIRED_ERRORS.leagueRead);
  }
  return session;
}
