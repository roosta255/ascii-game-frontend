import type { ReactNode } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import { useBzMatch } from "../../belzoni/useBzMatch";
import { BzMenuWithNews } from "../../belzoni/BzMenuWithNews";

// Milestone 6f: the frame of the Expedition, Goals and Modifiers pages: it
// loads the match, says so while it is loading, in the lobby or closed, and
// ends with the navigation bar.
export function BzMatchFrame({ children }: { children: (view: any, ruleset: any) => ReactNode }) {
  const { matchId } = useParams<{ matchId: string }>();
  const { account } = useAuth();
  const { view, ruleset, error } = useBzMatch(matchId!, account!);

  let body: ReactNode;
  if (!view) body = <p>{error ?? "Loading..."}</p>;
  else if (view.closed) body = <p>This match is closed.</p>;
  else if (view.phase === "LOBBY") body = <p>The match has not started yet.</p>;
  else body = children(view, ruleset);

  return (
    <div style={{ padding: 16 }}>
      {body}
      {view && error && <p style={{ color: "red" }}>{error}</p>}
      <BzMenuWithNews matchId={matchId!} view={view} />
    </div>
  );
}
