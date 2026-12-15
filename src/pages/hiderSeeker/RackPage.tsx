import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link, useNavigate } from "react-router-dom";
import { rackSlots, serverAccess, connectedServerIds } from "../../hiderSeeker/rack";
import { moveBlockedReason } from "../../hiderSeeker/statusLine";
import { previewMove } from "../../hiderSeeker/turnPreview";
import { availableText, connectionsAvailableText } from "../../hiderSeeker/available";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function RackPage() {
  const { mode, view, publicView, client, run } = useHsMatch();
  const navigate = useNavigate();
  
  const currentView = mode === "PLAY" ? view : publicView;
  if (!currentView) {
    return <p>Loading...</p>;
  }
  
  const slots = rackSlots(currentView.servers);
  const isHider = mode === "PLAY";
  // Connect and Disconnect are moves, so they show only while the hider may move
  const canMove = isHider && moveBlockedReason(currentView) === null;
  
  const tableRows = slots.map((slot, index) => {
    if (!slot.server) {
      return (
        <tr key={index} style={CARD_ROW_STYLE}>
          <td style={CARD_CELL_STYLE}>Server {index}: empty</td>
        </tr>
      );
    }
    
    // Active server row: name, then lights, then buttons, each on its own line
    const server = slot.server;
    const id = server.server_id;
    const access = isHider ? serverAccess(currentView, id) : null;
    
    return (
      <tr key={index} style={CARD_ROW_STYLE}>
        <td style={CARD_CELL_STYLE}>
          <div>
            <Link to={`/hs/${currentView.match_id}/servers/${id}`}>Server {id}</Link>
          </div>
          <div>
            <span aria-label={`server ${id} heat ${server.lights.heat ? 'on' : 'off'}`}>
              HEAT {server.lights.heat ? "■" : "\xB7"}
            </span>{" "}
            <span aria-label={`server ${id} errors ${server.lights.errors ? 'on' : 'off'}`}>
              ERR {server.lights.errors ? "■" : "\xB7"}
            </span>{" "}
            <span aria-label={`server ${id} seeker ${server.lights.seeker_connected ? 'connected' : 'disconnected'}`}>
              SEEK {server.lights.seeker_connected ? "■" : "\xB7"}
            </span>
          </div>
          {isHider && (
            <div>
              {canMove && access === "DISCONNECTED" && (
                <button disabled={currentView.team_connections === 0}
                        onClick={() => run(() => client.submitMove(currentView.match_id, currentView.self.account, currentView.revision, "PLAY", { type: "CONNECT", server_id: id }))}>
                  Connect ({connectionsAvailableText(currentView)})
                </button>
              )}
              {access === "HERE" && (
                <button onClick={() => navigate(`/hs/${currentView.match_id}/servers/${id}`)}>
                  Open
                </button>
              )}
              {canMove && access === "HERE" && (
                <button onClick={() => run(() => client.submitMove(currentView.match_id, currentView.self.account, currentView.revision, "PLAY", { type: "DISCONNECT", server_id: id }))}>
                  Disconnect
                </button>
              )}
              {canMove && (
                <button disabled={currentView.self.loa < 1}
                        onClick={() => run(() => client.submitMove(currentView.match_id, currentView.self.account, currentView.revision, "PLAY", { type: "REMOVE_SERVER", server_id: id }))}>
                  Remove server ({availableText(currentView, ["LOA"])})
                </button>
              )}
            </div>
          )}
        </td>
      </tr>
    );
  });
  
  const table = (
    <table style={CARD_TABLE_STYLE}>
      <thead>
        <tr style={CARD_HEAD_ROW_STYLE}>
          <th style={CARD_HEAD_CELL_STYLE}>Server</th>
        </tr>
      </thead>
      <tbody>{tableRows}</tbody>
    </table>
  );
  
  // One Add server button below the table: the backend builds in the lowest free slot.
  if (canMove) {
    return (
      <>
        {table}
        <button disabled={currentView.self.loa < 1}
                onClick={() => run(() => client.submitMove(currentView.match_id, currentView.self.account, currentView.revision, "PLAY", { type: "ADD_SERVER" }))}>
          Add server ({availableText(currentView, ["LOA"])})
        </button>
        <p>{previewMove(currentView, "ADD_SERVER").summary}</p>
      </>
    );
  }
  
  return table;
}
