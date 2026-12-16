// Milestone 59: view links. A view link is a URL an AI (or anyone) can read
// with no session to see one player's current view of one match. The
// backend signs it; the page asks for it with the player's session.
import { useEffect, useState } from "react";

export type ViewLinkGame = "hs" | "bz" | "pd";

const MATCH_PATHS: Record<ViewLinkGame, string> = {
  hs: "/api/v1/matches/",
  bz: "/api/v1/belzoni/matches/",
  pd: "/api/match/",
};

// The URL that answers {path} of the account's view link.
export function viewLinkRequestUrl(apiBase: string, game: ViewLinkGame, matchId: string, account: string): string {
  return `${apiBase}${MATCH_PATHS[game]}${encodeURIComponent(matchId)}/view-link?account=${encodeURIComponent(account)}`;
}

// The full view link URL, or null when the backend gives none (not a player
// of the match, not signed in, or a failed request).
export async function fetchViewLinkUrl(
  apiBase: string,
  fetcher: (url: string, init?: RequestInit) => Promise<Response>,
  game: ViewLinkGame,
  matchId: string,
  account: string
): Promise<string | null> {
  try {
    const response = await fetcher(viewLinkRequestUrl(apiBase, game, matchId, account));
    if (!response.ok) return null;
    const body = await response.json();
    return typeof body?.path === "string" && body.path.startsWith("/api/") ? `${apiBase}${body.path}` : null;
  } catch {
    return null;
  }
}

// The account's view link URL for the match, fetched once per match and
// account while enabled; null until it arrives or when there is none.
export function useViewLink(
  game: ViewLinkGame,
  matchId: string | null | undefined,
  account: string | null | undefined,
  enabled: boolean
): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!enabled || !matchId || !account) return;
    let live = true;
    fetchViewLinkUrl(API_BASE, (u, init) => fetch(u, init), game, matchId, account).then((found) => {
      if (live) setUrl(found);
    });
    return () => {
      live = false;
    };
  }, [game, matchId, account, enabled]);
  return url;
}

// Copies text with clipboard; resolves to the line to show after it.
export async function copyText(text: string, clipboard: Pick<Clipboard, "writeText"> | undefined): Promise<string> {
  try {
    if (!clipboard) return "Copy failed.";
    await clipboard.writeText(text);
    return "Copied.";
  } catch {
    return "Copy failed.";
  }
}
