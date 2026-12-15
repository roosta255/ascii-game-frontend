import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { createBzClient } from "../../belzoni/bzApi";
import { roomLines } from "../../belzoni/roomRows";
import { actionText, knowledgeText, objectLines } from "../../belzoni/objectRows";
import { useAuth } from "../../AuthContext";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { BZ_REFRESH_MS } from "./BelzoniMatchPage";
import { BzMenu } from "../../belzoni/BzMenu";

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

// /bz/<id>/rooms/<room> (milestone 6d): one room of a started match, its
// objects (each boxed) and the actions (work orders) the player may give for
// each object and for the room itself. Actions are only described here.
export default function BelzoniRoomPage() {
  const { matchId, roomId } = useParams<{ matchId: string; roomId: string }>();
  const { account } = useAuth();
  const [view, setView] = useState<any | null>(null);
  const [ruleset, setRuleset] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await client.getMatch(matchId!, account!);
    if (response.status === 200) {
      setView(response.body);
      setError(null);
    } else {
      setError(response.body?.message ?? `Could not load the match (${response.status})`);
    }
  }, [matchId, account]);

  useEffect(() => {
    load();
    const timer = setInterval(load, BZ_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    client.getRuleset().then((response) => {
      if (response.status === 200) setRuleset(response.body);
    });
  }, []);

  const back = (
    <p>
      <Link to={`/bz/${matchId}`}>Match</Link> · <Link to="/bz">Belzoni matches</Link> · <Link to="/">Main Menu</Link>
    </p>
  );
  if (!view) {
    return <div style={{ padding: 16 }}>{back}<p>{error ?? "Loading..."}</p><BzMenu matchId={matchId!} /></div>;
  }

  const room = (view.rooms ?? []).find((r: any) => String(r.id) === roomId);
  if (!room) {
    return <div style={{ padding: 16 }}>{back}<p>This room is not known yet.</p><BzMenu matchId={matchId!} /></div>;
  }

  const isPlayer = view.audience === "PLAYER";
  const objects = (view.objects ?? []).filter((o: any) => o.room === room.id);
  const actionList = (label: string, names: string[] | undefined) => (
    <div>
      {!isPlayer ? (
        "Actions show for players in the match."
      ) : names && names.length > 0 ? (
        <ul aria-label={label} style={{ margin: 0, paddingLeft: "1.25rem" }}>
          {names.map((name) => <li key={name}>{actionText(ruleset, name)}</li>)}
        </ul>
      ) : (
        "No actions now."
      )}
    </div>
  );

  return (
    <div style={{ padding: 16 }}>
      {back}
      <div data-testid="room-summary" style={CARD_STYLE}>
        {roomLines(view, room).map((line, index) => <div key={index}>{line}</div>)}
        {(room.knowledge ?? []).map((entry: any) => <div key={entry.trait}>{knowledgeText(entry)}</div>)}
        <div>Room actions:</div>
        {actionList(`Room ${room.id} actions`, room.offered)}
      </div>
      <h3>Objects</h3>
      {objects.length === 0 ? (
        <p>No objects in this room.</p>
      ) : (
        <table aria-label="Objects">
          <thead>
            <tr>
              <th>Object</th>
            </tr>
          </thead>
          <tbody>
            {objects.map((object: any) => (
              <tr key={object.id}>
                <td>
                  <div data-testid="object-card" style={CARD_STYLE}>
                    {objectLines(ruleset, object).map((line, index) => <div key={index}>{line}</div>)}
                    <div>Actions:</div>
                    {actionList(`Object ${object.id} actions`, object.offered)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      <BzMenu matchId={matchId!} />
    </div>
  );
}
