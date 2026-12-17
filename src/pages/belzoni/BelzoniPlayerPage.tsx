import { useParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import { BzMatchFrame } from "./BzMatchFrame";
import { useTurnOptions } from "../../belzoni/turnOptions";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/player (milestone 10b): the player's two turn options. Auto turn
// advance ends the turn after 10 seconds with no change; Veto turn advance
// blocks that for everyone. Both are kept in this browser and sent to the
// server by every match page (BzMenu).
export default function BelzoniPlayerPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const { account } = useAuth();
  const { options, answer, change } = useTurnOptions(matchId!, account!);
  const names = (list: string[] | undefined) => (list && list.length > 0 ? list.join(", ") : "none");
  return (
    <BzMatchFrame>
      {(view) => {
        const seated = view.audience === "PLAYER";
        return (
          <>
            <h3>Player</h3>
            {!seated ? (
              <p>Options show for players in the match.</p>
            ) : (
              <div data-testid="turn-options" style={CARD_STYLE}>
                <div>
                  <label>
                    <input
                      type="checkbox"
                      checked={options.auto}
                      onChange={(e) => change({ ...options, auto: e.target.checked })}
                    />
                    Auto turn advance
                  </label>
                </div>
                <div>
                  <label>
                    <input
                      type="checkbox"
                      checked={options.veto}
                      onChange={(e) => change({ ...options, veto: e.target.checked })}
                    />
                    Veto turn advance
                  </label>
                </div>
                <div>Auto on: {names(answer?.auto_players)}</div>
                <div>Veto on: {names(answer?.veto_players)}</div>
              </div>
            )}
          </>
        );
      }}
    </BzMatchFrame>
  );
}
