import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { serverAccess, connectedServerIds } from "../../hiderSeeker/rack";
import { apCost, effectText, SERVER_ACTION_ROWS } from "../../hiderSeeker/actions";
import { previewMove } from "../../hiderSeeker/turnPreview";
import { moveBlockedReason } from "../../hiderSeeker/statusLine";
import { actionName } from "../../hiderSeeker/viewText";
import { resourceLabel } from "../../hiderSeeker/rewardText";
import { availableText } from "../../hiderSeeker/available";
import { Link, useParams } from "react-router-dom";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

function ServerActionsPageInner() {
  const { serverId: serverIdParam } = useParams<{ serverId: string }>();
  const n = parseInt(serverIdParam || '0', 10);
  
  const { matchId, view, account, client, run } = useHsMatch();
  
  if (!view) {
    return null;
  }
  
  // Check if the hider is connected to this server
  const access = serverAccess(view, n);
  
  // If not connected, show message and exit early
  if (access !== "HERE") {
    return (
      <>
        <p>You're not connected to server {n}.</p>
        <Link to={`/hs/${matchId}/servers/${n}`}>Back to server details</Link>
      </>
    );
  }
  
  const blockedReason = moveBlockedReason(view);
  
  // Get actions from the view, falling back to SERVER_ACTION_ROWS if not present
  const server = view.servers.find((s: any) => s.server_id === n);
  const actions = Array.isArray(server?.actions) ? server.actions : null;
  
  // If no actions available, fall back to legacy rows
  const rowsToDisplay = actions || SERVER_ACTION_ROWS;
  
  return (
    <table style={CARD_TABLE_STYLE}>
      <thead>
        <tr style={CARD_HEAD_ROW_STYLE}>
          <th style={CARD_HEAD_CELL_STYLE}>Action</th>
          <th style={CARD_HEAD_CELL_STYLE}>AP</th>
          <th style={CARD_HEAD_CELL_STYLE}>Visible effect</th>
          <th style={CARD_HEAD_CELL_STYLE}>If played now</th>
          <th style={CARD_HEAD_CELL_STYLE}>Buttons</th>
        </tr>
      </thead>
      <tbody>
        {rowsToDisplay.map((entry: any) => {
          // Determine if this is a legacy row (string) or new action (object)
          const isLegacyRow = !actions && SERVER_ACTION_ROWS.includes(entry);
          
          // For legacy rows, entry is a string type
          const type = isLegacyRow ? entry : entry.type;
          
          // Handle cost rendering for legacy rows vs new actions
          let costText = "0 AP";
          if (isLegacyRow) {
            // Legacy row - use apCost function
            const ap = apCost(view, type);
            costText = `${ap}`;
          } else {
            // New action - handle costs array
            if (Array.isArray(entry.costs) && entry.costs.length > 0) {
              const costParts = entry.costs.map((cost: any) => `${cost.amount} ${resourceLabel(cost.resource)}`);
              costText = costParts.join(", ");
            }
          }
          
          // Handle effect rendering
          let effectTextValue = "";
          if (isLegacyRow) {
            // Legacy row - use effectText function
            effectTextValue = effectText(view, type);
          } else {
            // New action - handle effects array
            if (Array.isArray(entry.effects) && entry.effects.length > 0) {
              effectTextValue = entry.effects.join("; ");
            } else if (SERVER_ACTION_ROWS.includes(type)) {
              // FE-462: an old action with no effect texts keeps today's text
              effectTextValue = effectText(view, type);
            }
          }
          
          const preview = previewMove(view, type).summary;
          // Milestone 51: the button says how much of each resource it spends the player has.
          const spent = !isLegacyRow && Array.isArray(entry.costs) && entry.costs.length > 0
            ? entry.costs.map((cost: any) => cost.resource)
            : ["ACTION_POINTS"];
          
          return (
            <tr key={type} style={CARD_ROW_STYLE}>
              <td style={CARD_CELL_STYLE}>{actionName(type)}</td>
              <td style={CARD_CELL_STYLE}>{costText}</td>
              <td style={CARD_CELL_STYLE}>{effectTextValue}</td>
              <td style={CARD_CELL_STYLE}>{preview}</td>
              <td style={CARD_CELL_STYLE}>
                {blockedReason ? (
                  <p>{blockedReason}</p>
                ) : (
                  <button 
                    onClick={() => run(() => client.submitMove(matchId, account, view.revision, "PLAY", { type, server_id: n }))}
                  >
                    Play ({availableText(view, spent)})
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function ServerActionsPage() {
  return <HiderOnly><ServerActionsPageInner /></HiderOnly>;
}