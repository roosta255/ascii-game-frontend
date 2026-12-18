import { BzMatchFrame } from "./BzMatchFrame";
import { curseLines, modifierLines } from "../../belzoni/expeditionRows";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/modifiers (milestone 6f, 15e): the modifiers in play, each in its
// own box: the active ones (a met goal's reward, a worked object's active
// modifier), then the curses that have been triggered. Inactive modifiers,
// unmet goals' rewards and curses not yet triggered stay hidden.
export default function BelzoniModifiersPage() {
  return (
    <BzMatchFrame>
      {(view, ruleset) => {
        const modifiers = view.modifiers ?? [];
        const curses = view.triggered_curses ?? [];
        const cards = [
          ...modifiers.map((modifier: any) => modifierLines(ruleset, view, modifier)),
          ...curses.map((curse: any) => curseLines(curse)),
        ];
        return (
          <>
            <h3>Modifiers</h3>
            {cards.length === 0 ? (
              <p>No modifiers are in play.</p>
            ) : (
              <table aria-label="Modifiers">
                <thead>
                  <tr>
                    <th>Modifier</th>
                  </tr>
                </thead>
                <tbody>
                  {cards.map((lines: string[], index: number) => (
                    <tr key={index}>
                      <td>
                        <div data-testid="modifier-card" style={CARD_STYLE}>
                          {lines.map((line, i) => <div key={i}>{line}</div>)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        );
      }}
    </BzMatchFrame>
  );
}
