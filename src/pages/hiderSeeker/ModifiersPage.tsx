import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

// The match's modifiers, as the backend describes them (milestone 26).
// One single-column table so it fits a phone's width; every text comes
// from the view, none is built here.
export function ModifiersPage() {
  const { mode, view, publicView } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  if (!currentView) {
    return <p>Loading...</p>;
  }

  const modifiers: any[] = currentView.modifiers ?? [];
  const overflows: number = currentView.modifier_chain_overflows ?? 0;

  return (
    <>
      {modifiers.length === 0 ? (
        <p>No modifiers in this match.</p>
      ) : (
        <table style={CARD_TABLE_STYLE}>
          <thead>
            <tr style={CARD_HEAD_ROW_STYLE}>
              <th style={CARD_HEAD_CELL_STYLE}>Modifier</th>
            </tr>
          </thead>
          <tbody>
            {modifiers.map((modifier) => (
              <tr key={modifier.id} style={CARD_ROW_STYLE}>
                <td style={CARD_CELL_STYLE}>
                  <div>
                    <strong>{modifier.title}</strong>
                    {!modifier.enabled && " (off)"}
                  </div>
                  <div>{modifier.trigger}</div>
                  {modifier.effects.map((effect: any, index: number) => (
                    <div key={index}>
                      {effect.text} Now {effect.value} ({effect.stacks} {effect.stacks === 1 ? "stack" : "stacks"}).
                    </div>
                  ))}
                  <div>
                    {modifier.progress !== null && `Progress ${modifier.progress} / ${modifier.interval}. `}
                    Activated {modifier.activations} {modifier.activations === 1 ? "time" : "times"}.
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {overflows > 0 && <p>Modifier chains were cut short {overflows} {overflows === 1 ? "time" : "times"}.</p>}
    </>
  );
}
