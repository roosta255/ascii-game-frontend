import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { resourceRows } from "../../hiderSeeker/playerResources";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function PlayerPage() {
  const { view, mode, autoTick, setAutoTick } = useHsMatch();
  
  if (!view || mode !== "PLAY") {
    return null;
  }
  
  return (
    <HiderOnly>
      {view.phase === "ACTIVE" && (
        <>
          <button aria-pressed={autoTick} onClick={() => setAutoTick(!autoTick)}>
            Auto-advance: {autoTick ? "ON" : "OFF"}
          </button>
          <p>While ON, every 10 seconds this device asks for 1 tick. The server only advances if no hider has acted in the last 10 seconds.</p>
        </>
      )}
      <table style={CARD_TABLE_STYLE}>
        <thead>
          <tr style={CARD_HEAD_ROW_STYLE}>
            <th style={CARD_HEAD_CELL_STYLE}>Resource</th>
            <th style={CARD_HEAD_CELL_STYLE}>Value</th>
          </tr>
        </thead>
        <tbody>
          {resourceRows(view).map((row, index) => (
            <tr key={index} style={CARD_ROW_STYLE}>
              <td style={CARD_CELL_STYLE}>{row.name}</td>
              <td style={CARD_CELL_STYLE}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}