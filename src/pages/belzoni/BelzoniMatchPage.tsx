import React from "react";
import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { createBzClient } from "../../belzoni/bzApi";
import { roomLines } from "../../belzoni/roomRows";
import { actionEnabled, actionReason, groupActions } from "../../belzoni/actions";
import { ActionForm } from "../../belzoni/ActionForm";
import { useAuth } from "../../AuthContext";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { BzMenu } from "../../belzoni/BzMenu";
import { ViewLink } from "../../ViewLink";
import { siteLine, finishedText } from "../../belzoni/site";

// Make sure React is properly imported for JSX
const { createElement } = React;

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
    return <div style={{ padding: 16 }}><p>{error ?? "Loading..."}</p><BzMenu matchId={matchId!} /></div>;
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
    // The ruleset isn't loaded here: Investigate and Investigate exits have no
    // items and take 1 pillager, the form's defaults. A hidden room's card offers
    // Investigate; an unhidden room's card offers Investigate exits (milestone 21).
    // The ruleset isn't loaded here: Investigate and Investigate exits have no
    // items and take 1 pillager, the form's defaults. A hidden room's card offers
    // Investigate; an unhidden room's card offers Investigate exits (milestone 21).
    const investigate = (room: any) => {
      if (view.audience !== "PLAYER") return null;
      
      // BZ-2951: Find the appropriate order considering torch/lamp orders
      let key = room.hidden ? "INVESTIGATE" : "INVESTIGATE_EXITS";
      const plainKey = key;
      const torchKey = `${key}_TORCH`;
      const lampKey = `${key}_LAMP`;
      
      // Look for the plain work order key first
      let foundOrder = groupActions(null, room.orders).find((a) => a.key === plainKey);
      
      // If not enabled, look for torch then lamp orders
      if (!foundOrder || !actionEnabled(foundOrder)) {
        foundOrder = groupActions(null, room.orders).find((a) => a.key === torchKey && actionEnabled(a));
      }
      
      if (!foundOrder || !actionEnabled(foundOrder)) {
        foundOrder = groupActions(null, room.orders).find((a) => a.key === lampKey && actionEnabled(a));
      }
      
      // If none enabled, use the first offered order
      if (!foundOrder) {
        const allOrders = groupActions(null, room.orders);
        foundOrder = allOrders.length > 0 ? allOrders[0] : null;
      }
      
      // If we still don't have an order, check for TARGET_BUSY and return in-progress message
      if (!foundOrder) {
        // Check if there's an order with TARGET_BUSY in the original orders array
        const hasBusyOrder = (room.orders || []).some((order: any) => 
          (order.work_order === plainKey || order.work_order === torchKey || order.work_order === lampKey) && 
          order.blocked === "TARGET_BUSY");
        if (hasBusyOrder) {
          return <div>{key} in progress...</div>;
        }
        return null;
      }
      
      // Determine the title and suffix for the button
      let title = plainKey === "INVESTIGATE" ? "Investigate" : "Investigate exits";
      let formTitle = title;
      
      if (foundOrder.key === torchKey) {
        title += " (Torch)";
        formTitle += " (Torch)";
      } else if (foundOrder.key === lampKey) {
        title += " (Lamp)";
        formTitle += " (Lamp)";
      }
      
      // Create action with the proper title
      const action = { ...foundOrder, title: formTitle };
      const reason = actionReason(null, view, action);
      
      // Check if the selected order is blocked by MISSING_ITEMS
      const isBlockedByMissingItems = (room.orders || []).some(
        (order: any) => order.work_order === foundOrder.key && order.blocked === "MISSING_ITEMS"
      );
      
      // Ensure we're not passing undefined to ActionForm - this should never happen but TypeScript is strict
      if (!action) {
        return null;
      }
      
      return (
        <div>
          <button 
            type="button" 
            disabled={isBlockedByMissingItems || !actionEnabled(action)} 
            onClick={() => setInvestigating(room.id)}
          >
            {title}
          </button>
          {isBlockedByMissingItems && <span> too dark: needs a torch or a lamp</span>}
          {reason && !isBlockedByMissingItems && <span> {reason}</span>}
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
    
    const finished = finishedText(view);
    body = (
      <>
        {finished && <p>{finished}</p>}
        <p>Match {view.match_id} · Turn {view.turn} · {view.phase}
          {view.phase === "COMPLETE" && view.outcome !== "NONE" ? ` · ${formatEnumName(view.outcome)}` : ""}</p>
        <p>Objective {meters.objective} / {meters.objective_threshold} · Forfeit {meters.forfeit} / {meters.forfeit_threshold}</p>
        {view.site && <p>{siteLine(view)}</p>}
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
      <BzMenu matchId={matchId!} />
    </div>
  );
}
