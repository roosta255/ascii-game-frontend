import { EVENT_LOG_LINES } from "./eventLog";

const LINE_EM = 1.25;
const LINE_HEIGHT = `${LINE_EM}em`;

// Milestone 51: the header's event log, newest line at the top. It always
// shows EVENT_LOG_LINES lines (blank ones until there are enough events), each
// cut to one line, so updates never change its height; it fills the page's
// phone-wide column.
export function EventLog({ lines }: { lines: string[] }) {
  const rows = Array.from({ length: EVENT_LOG_LINES }, (_, i) => lines[i] ?? "");
  return (
    <ol aria-label="Event log"
        style={{ listStyle: "none", margin: 0, padding: 0, width: "100%", overflow: "hidden",
                 height: `${EVENT_LOG_LINES * LINE_EM}em` }}>
      {rows.map((line, index) => (
        <li key={index}
            style={{ height: LINE_HEIGHT, lineHeight: LINE_HEIGHT, whiteSpace: "nowrap", overflow: "hidden",
                     textOverflow: "ellipsis" }}>
          {line === "" ? " " : line}
        </li>
      ))}
    </ol>
  );
}
