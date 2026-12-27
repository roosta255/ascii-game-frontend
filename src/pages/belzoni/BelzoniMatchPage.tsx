import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { createBzClient } from "../../belzoni/bzApi";
import { roomLines } from "../../belzoni/roomRows";
import { actionEnabled, actionReason, groupActions, lightOf } from "../../belzoni/actions";
import { ActionForm } from "../../belzoni/ActionForm";
import { useAuth } from "../../AuthContext";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { BzMenuWithNews } from "../../belzoni/BzMenuWithNews";
import { ViewLink } from "../../ViewLink";
import { finishedText, siteLine } from "../../belzoni/site";

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

// The match is re-read this often, so other players' moves show up.
export const BZ_REFRESH_MS = 5000;

// /bz/<id> (milestone 54): a lobby shows its seats (and Start for the host);
// a started match shows a table of its rooms and what is in them, each room
// in its own box like the /hs match rows. Milestone 11d: a hidden room's box
// has an Investigate button when the player may investigate it.
export default function BelzoniMatchPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { account } = useAuth();
  const [view, setView] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [investigating, setInvestigating] = useState<number | null>(null);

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

  const start = async () => {
    const response = await client.startMatch(matchId!, account!, view.revision);
    if (response.status === 200) {
      load();
    } else if (response.status === 409) {
      await load();
      setError("The lobby changed. The page is up to date now: press Start again.");
    } else {
      setError(response.body?.message ?? `Start failed (${response.status})`);
    }
  };

  // Milestone 56: no header links line; the Navigation bar below has them.
  if (!view) {
    return <div style={{ padding: 16 }}><p>{error ?? "Loading..."}</p><BzMenuWithNews matchId={matchId!} view={null} /></div>;
  }

  let body;
  if (view.closed) {
    body = <p>This match is closed.</p>;
  } else if (view.phase === "LOBBY") {
    body = (
      <>
        <p>Match {view.match_id}, lobby</p>
        <p>Host: {view.host}</p>
        <ul aria-label="Players" style={{ listStyle: "none", padding: 0 }}>
          {view.seats.map((seat: any) => (
            <li key={seat.player} style={CARD_STYLE}>Player {seat.player}: {seat.account}</li>
          ))}
        </ul>
        {view.host === account && <button onClick={start}>Start</button>}
      </>
    );
  } else {
    const meters = view.meters;
    const submit = async (command: Record<string, unknown>) => {
    const response = await client.submitCommand(matchId!, account!, command, view.revision);
    if (response.status === 409) {
      await load();
    }
    return response;
  };
    // The ruleset isn't loaded here: Investigate and Investigate exits take 1
    // pillager, the form's default. Milestone 29e: a dark room offers them with a
    // torch or a lamp instead; one button starts the first that can start. A hidden room's card offers
    // Investigate; an unhidden room's card offers Investigate exits (milestone 21).
    const investigate = (room: any) => {
      if (view.audience !== "PLAYER") return null;
      const key = room.hidden ? "INVESTIGATE" : "INVESTIGATE_EXITS";
      const title = room.hidden ? "Investigate" : "Investigate exits";
      
      // BZ-3013: use the plain key (without light suffix) to find the action
      const plainKey = key; // This is the base key without _TORCH or _LAMP
      const choices = groupActions(null, room.orders).filter((a) => {
        // Check if this action's key matches the plain key (without light suffix)
        // or if it's a grouped action that has light orders
        return a.key === plainKey || 
               (a.orders.some(o => lightOf(o.work_order)) && 
                a.key === plainKey); // This handles the case where we have grouped actions
      });
      
      // Find the action with the plain key (without light suffix)
      const foundAction = choices.find(a => a.key === plainKey);
      
      if (!foundAction) {
        // Check if there's an order with TARGET_BUSY in the original orders array
        const hasBusyOrder = (room.orders || []).some((order: any) => {
          const baseKey = order.work_order.replace(/_(TORCH|LAMP)$/, '');
          return baseKey === key && order.blocked === "TARGET_BUSY";
        });
        if (hasBusyOrder) {
          return <div>{title} in progress...</div>;
        }
        return null;
      }
      
      // BZ-3013: Use the plain title for button label and form title
      const action = { ...foundAction, title };
      
      // Check if this action has light orders
      const hasLightOrders = action.orders.some((order) => lightOf(order.work_order));
      
      // For actions with light orders, we need to determine if they're blocked due to missing light
      let reason = "";
      if (!actionEnabled(action)) {
        reason = actionReason(null, view, action);
      }
      
      return (
        <div>
          <button 
            type="button" 
            disabled={!actionEnabled(action)} 
            onClick={() => setInvestigating(room.id)}
          >
            {title}
          </button>
          {reason && <span> {reason}</span>}
          {investigating === room.id && (
            <ActionForm
              ruleset={null}
              view={view}
              action={action}
              targetKind="ROOM"
              targetId={room.id}
              submit={submit}
              onStarted={() => { setInvestigating(null); load(); }}
              onClose={() => setInvestigating(null)}
            />
          )}
        </div>
      );
    };
    body = (
      <>
        <p>Match {view.match_id} · Turn {view.turn} · {view.phase}
          {view.phase === "COMPLETE" && view.outcome !== "NONE" ? ` · ${formatEnumName(view.outcome)}` : ""}</p>
        {finishedText(view) && <p>{finishedText(view)}</p>}
        {view.site && <p>{siteLine(view)}</p>}
        <p>Objective {meters.objective} / {meters.objective_threshold} · Forfeit {meters.forfeit} / {meters.forfeit_threshold}</p>
        <table aria-label="Rooms">
          <thead>
            <tr>
              <th>Room</th>
            </tr>
          </thead>
          <tbody>
            {view.rooms.map((room: any) => (
              <tr key={room.id}>
                <td>
                  <div data-testid="room-card" style={CARD_STYLE}>
                    {roomLines(view, room).map((line, index) => (
                      <div key={index}>
                        {/* Milestone 6d: the room's first line links to its own page. */}
                        {index === 0 ? <Link to={`/bz/${view.match_id}/rooms/${room.id}`}>{line}</Link> : line}
                      </div>
                    ))}
                    {investigate(room)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      {body}
      {/* Milestone 59: a seated player's view link. */}
      {!view.closed && account && view.seats?.some((seat: any) => seat.account === account) && (
        <ViewLink game="bz" matchId={matchId!} account={account} />
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      <BzMenuWithNews matchId={matchId!} view={view} />
    </div>
  );
}