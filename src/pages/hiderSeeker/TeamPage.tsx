import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link } from "react-router-dom";
import { HiderOnly } from "./HsLayout";
import { connectedServerIds } from "../../hiderSeeker/rack";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function TeamPage() {
  const { view, publicView, mode } = useHsMatch();
  
  // For a hider, we show team members (excluding self)
  // For a spectator, we show all hiders
  const hiders = mode === "PLAY" ? view?.team : publicView?.hiders;
  
  if (!hiders) {
    return null;
  }
  
  return (
    <HiderOnly>
      <table style={CARD_TABLE_STYLE}>
        <thead>
          <tr style={CARD_HEAD_ROW_STYLE}>
            <th style={CARD_HEAD_CELL_STYLE}>Hider</th>
            <th style={CARD_HEAD_CELL_STYLE}>Account</th>
            <th style={CARD_HEAD_CELL_STYLE}>Status</th>
            <th style={CARD_HEAD_CELL_STYLE}>Server</th>
          </tr>
        </thead>
        <tbody>
          {hiders.map((hider: { hider_id: number; account?: string; status: string; server_id: number | null }, index: number) => (
            <tr key={index} style={CARD_ROW_STYLE}>
              <td style={CARD_CELL_STYLE}>T{hider.hider_id}</td>
              <td style={CARD_CELL_STYLE}>{hider.account || "open"}</td>
              <td style={CARD_CELL_STYLE}>{hider.status}</td>
              <td style={CARD_CELL_STYLE}>
                {connectedServerIds(hider).length > 0 ? (
                  connectedServerIds(hider).map((serverId: number) => (
                    <span key={serverId}>
                      <Link to={`/hs/m1/servers/${serverId}`}>server {serverId}</Link>&nbsp;
                    </span>
                  ))
                ) : (
                  "disconnected"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}