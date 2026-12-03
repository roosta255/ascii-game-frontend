import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { resourceRows } from "../../hiderSeeker/playerResources";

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
      <table>
        <thead>
          <tr>
            <th>Resource</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          {resourceRows(view).map((row, index) => (
            <tr key={index}>
              <td>{row.name}</td>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}