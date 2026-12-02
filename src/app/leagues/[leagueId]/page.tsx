import { redirect } from "next/navigation";
import { LiveLeagueView } from "@/components/live-league-view";
import { LiveSessionProvider } from "@/components/live-session";
import { SessionBar } from "@/components/session-bar";
import { parseConvexId } from "@/lib/convex-ids";
import { getCurrentAccessTier, getSessionToken } from "@/lib/session";
import { tierAllowsLeagueRead } from "../../../../lib/auth/tiers";

export default async function LeaguePage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId: rawLeagueId } = await params;
  const leagueId = parseConvexId<"leagues">(rawLeagueId);
  if (!leagueId) redirect("/");

  const [tier, sessionToken] = await Promise.all([
    getCurrentAccessTier(),
    getSessionToken(),
  ]);
  if (!sessionToken || !tierAllowsLeagueRead(tier)) {
    redirect(`/gate?next=/leagues/${leagueId}`);
  }

  return (
    <>
      <SessionBar tier={tier} />
      <LiveSessionProvider sessionToken={sessionToken}>
        <LiveLeagueView leagueId={leagueId} />
      </LiveSessionProvider>
    </>
  );
}
