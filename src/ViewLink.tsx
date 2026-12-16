import { useViewLink, ViewLinkGame } from "./viewLink";

// Milestone 59: a link reading "view" to the player's view link (opens the
// JSON in a new tab; "Copy link" copies the URL to give to an AI). Renders
// nothing until the link arrives, or when the account has none.
export function ViewLink({ game, matchId, account }: { game: ViewLinkGame; matchId: string; account: string }) {
  const url = useViewLink(game, matchId, account, true);
  if (!url) return null;
  return (
    <p>
      <a href={url} target="_blank" rel="noreferrer">view</a>
    </p>
  );
}
