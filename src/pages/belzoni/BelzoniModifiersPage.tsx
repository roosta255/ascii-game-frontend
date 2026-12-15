import { BzMatchFrame } from "./BzMatchFrame";
import { curseLines } from "../../belzoni/expeditionRows";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/modifiers (milestone 6f): the curses that have been triggered in
// this match, each in its own box. Curses not yet triggered stay hidden.
export default function BelzoniModifiersPage() {
  return (
    <BzMatchFrame>
      {(view) => {
        const curses = view.triggered_curses ?? [];
        return (
          <>
            <h3>Modifiers</h3>
            {curses.length === 0 ? (
              <p>No curses have been triggered.</p>
            ) : (
              <table aria-label="Modifiers">
                <thead>
                  <tr>
                    <th>Curse</th>
                  </tr>
                </thead>
                <tbody>
                  {curses.map((curse: any, index: number) => (
                    <tr key={index}>
                      <td>
                        <div data-testid="modifier-card" style={CARD_STYLE}>
                          {curseLines(curse).map((line, i) => <div key={i}>{line}</div>)}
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
