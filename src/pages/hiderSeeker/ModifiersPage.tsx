import { useHsMatch } from "../../hiderSeeker/HsMatchContext";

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
        <table>
          <thead>
            <tr>
              <th>Modifier</th>
            </tr>
          </thead>
          <tbody>
            {modifiers.map((modifier) => (
              <tr key={modifier.id}>
                <td>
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
