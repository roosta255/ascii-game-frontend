import { useParams } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import { BzMatchFrame } from "./BzMatchFrame";
import { useTurnOptions } from "../../belzoni/turnOptions";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { finishedText } from "../../belzoni/site";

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
        const finished = finishedText(view);
        
        return (
          <>
            <h3>Player</h3>
            {finished && <p>{finished}</p>}
            {!seated ? (
              <p>Options show for players in the match.</p>
            ) : (
              <div data-testid="turn-options" style={CARD_STYLE}>
                {finished ? (
                  <>
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.auto}
                          disabled={true}
                        />
                        Auto turn advance
                      </label>
                    </div>
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.veto}
                          disabled={true}
                        />
                        Veto turn advance
                      </label>
                    </div>
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.skipAllIdle}
                          disabled={true}
                        />
                        Ignore auto turn when all pillagers are idle
                      </label>
                    </div>
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.skipAnyIdle}
                          disabled={true}
                        />
                        Ignore auto turn when any pillager is idle
                      </label>
                    </div>
                  </>
                ) : (
                  <>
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
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.skipAllIdle}
                          onChange={(e) => change({ ...options, skipAllIdle: e.target.checked })}
                        />
                        Ignore auto turn when all pillagers are idle
                      </label>
                    </div>
                    <div>
                      <label>
                        <input
                          type="checkbox"
                          checked={options.skipAnyIdle}
                          onChange={(e) => change({ ...options, skipAnyIdle: e.target.checked })}
                        />
                        Ignore auto turn when any pillager is idle
                      </label>
                    </div>
                  </>
                )}
                <div>Auto on: {names(answer?.auto_players)}</div>
                <div>Veto on: {names(answer?.veto_players)}</div>
                <div>Auto held (pillagers idle): {names(answer?.held_players)}</div>
                {answer?.all_idle !== undefined || answer?.any_idle !== undefined ? (
                  <div>Idle pillagers: {answer.all_idle ? 'all' : answer.any_idle ? 'some' : 'none'}</div>
                ) : null}
              </div>
            )}
          </>
        );
      }}
    </BzMatchFrame>
  );
}
