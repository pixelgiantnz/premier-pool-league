"use client";

import { useQuery, type OptionalRestArgsOrSkip } from "convex/react";
import type {
  FunctionArgs,
  FunctionReference,
  FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import {
  Component,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isSessionRequiredError } from "../../lib/auth/tiers";

const NOW_REFRESH_MS = 60_000;

type SessionArgs = { sessionToken: string; now: number };

const LiveSessionContext = createContext<SessionArgs | null>(null);

/**
 * `now` only advances once a minute: every change re-subscribes all live
 * queries, but session expiry still needs to be re-checked server-side.
 */
export function LiveSessionProvider({
  sessionToken,
  children,
}: {
  sessionToken: string;
  children: ReactNode;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), NOW_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <LiveSessionContext.Provider value={{ sessionToken, now }}>
      <SessionExpiryBoundary>{children}</SessionExpiryBoundary>
    </LiveSessionContext.Provider>
  );
}

export function useLiveQuery<
  Query extends FunctionReference<"query", "public", SessionArgs>,
>(
  query: Query,
  args: Omit<FunctionArgs<Query>, keyof SessionArgs>,
): FunctionReturnType<Query> | undefined {
  const session = useContext(LiveSessionContext);
  if (!session) {
    throw new Error("useLiveQuery must be used inside LiveSessionProvider");
  }

  const result = useQuery(
    query,
    ...([{ ...args, ...session }] as OptionalRestArgsOrSkip<Query>),
  );

  // A `now` tick re-subscribes and briefly yields undefined; keep showing the
  // previous result for the same args so the view doesn't flash to loading.
  const argsKey = JSON.stringify(args);
  const last = useRef<{ argsKey: string; value: FunctionReturnType<Query> }>(
    null,
  );
  if (result !== undefined) {
    last.current = { argsKey, value: result };
  }
  return result ?? (last.current?.argsKey === argsKey ? last.current.value : undefined);
}

function isSessionExpiredError(error: Error): boolean {
  return error instanceof ConvexError && isSessionRequiredError(error.data);
}

class SessionExpiryBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (isSessionExpiredError(error)) {
      const next = encodeURIComponent(window.location.pathname);
      window.location.assign(`/gate?next=${next}`);
    }
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="mx-auto max-w-xl px-6 py-16 text-center">
        <p className="text-lg font-semibold">Live data is unavailable</p>
        <p className="mt-2 text-sm text-white/60">
          {isSessionExpiredError(error)
            ? "Your session has ended. Redirecting to sign in…"
            : "Something went wrong loading this League."}
        </p>
      </div>
    );
  }
}
