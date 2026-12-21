import { Link } from "react-router-dom";
import { BzMatchFrame } from "./BzMatchFrame";
import { depotLine, pillagerLines } from "../../belzoni/expeditionRows";
import { orderTitle, pillagerTask, taskProgressText, taskTarget } from "../../belzoni/actions";
import { CARD_STYLE } from "../../hiderSeeker/cards";
import { formatEnumName } from "../../functions/formatEnumName";
import { siteLine } from "../../belzoni/site";

// /bz/<id>/expedition (milestone 6f): the goal and loss meters, the depot's
// resources and every pillager, each boxed. Belzoni milestone 14d: the meters
// box also shows the forfeit drift per turn and the relief per objective point.
// Belzoni milestone 17d: the calculated resources (ruleset class CALCULATED)
// are boxed under "Calculated" with their amount this turn, and left out of
// the depot.
export default function BelzoniExpeditionPage() {
  return (
    <BzMatchFrame>
      {(view, ruleset) => {
        const meters = view.meters;
        const calculated: string[] = (ruleset?.resources ?? [])
          .filter((r: any) => r.class === "CALCULATED").map((r: any) => r.name);
        // BZ-2953: the tallies show under Standing, not in the Depot
        const tallies: string[] = (ruleset?.resources ?? [])
          .filter((r: any) => r.class === "TALLY").map((r: any) => r.name);
        const depot = Object.keys(view.team.owned).filter(
          (name) => !calculated.includes(name) && !tallies.includes(name) && (view.team.owned[name] > 0 || view.team.available[name] > 0));
        
        return (
          <>
            <h3>Expedition</h3>
            {view.site && <p>{siteLine(view)}</p>}
            {tallies.length > 0 && (
              <>
                <h3>Standing</h3>
                <table aria-label="Standing">
                  <thead>
                    <tr>
                      <th>Resource</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tallies.map((name: string) => (
                      <tr key={name}>
                        <td>
                          <div data-testid="tally-card" style={CARD_STYLE}>
                            {formatEnumName(name)}: {view.team.owned[name] ?? 0}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <div data-testid="meters-card" style={CARD_STYLE}>
              <div>Goal (objective): {meters.objective} / {meters.objective_threshold}</div>
              <div>Loss (forfeit): {meters.forfeit} / {meters.forfeit_threshold}</div>
              {meters.forfeit_per_turn !== undefined && <div>Forfeit +{meters.forfeit_per_turn} per turn</div>}
              {meters.forfeit_relief_per_objective !== undefined && (
                <div>Forfeit -{meters.forfeit_relief_per_objective} per objective point won</div>
              )}
            </div>
            {calculated.length > 0 && (
              <>
                <h3>Calculated</h3>
                <table aria-label="Calculated">
                  <thead>
                    <tr>
                      <th>Resource</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calculated.map((name) => (
                      <tr key={name}>
                        <td>
                          <div data-testid="calculated-card" style={CARD_STYLE}>
                            {formatEnumName(name)}: {view.team.owned[name] ?? 0}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
            <h3>Depot</h3>
            {depot.length === 0 ? (
              <p>The depot is empty.</p>
            ) : (
              <table aria-label="Depot">
                <thead>
                  <tr>
                    <th>Resource</th>
                  </tr>
                </thead>
                <tbody>
                  {depot.map((name) => (
                    <tr key={name}>
                      <td>
                        <div data-testid="depot-card" style={CARD_STYLE}>
                          {depotLine(ruleset, name, view.team.owned[name], view.team.available[name])}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <h3>Pillagers</h3>
            {view.pillagers.length === 0 ? (
              <p>No pillagers.</p>
            ) : (
              <table aria-label="Pillagers">
                <thead>
                  <tr>
                    <th>Pillager</th>
                  </tr>
                </thead>
                <tbody>
                  {view.pillagers.map((pillager: any) => (
                    <tr key={pillager.id}>
                      <td>
                        <div data-testid="pillager-card" style={CARD_STYLE}>
                          {pillagerLines(view, pillager).map((line, index) => <div key={index}>{line}</div>)}
                          {(() => {
                            // Belzoni milestone 19b: the task this pillager works on.
                            const task = pillagerTask(view, pillager);
                            if (!task) return null;
                            const target = taskTarget(view, task);
                            return (
                              <div>
                                {`Task: ${orderTitle(ruleset, task.work_order)} on `}
                                {target.room != null ? (
                                  <Link to={`/bz/${view.match_id}/rooms/${target.room}`}>{target.text}</Link>
                                ) : (
                                  target.text
                                )}
                                {` ${taskProgressText(task)}`}
                              </div>
                            );
                          })()}
                          <div>
                            In <Link to={`/bz/${view.match_id}/rooms/${pillager.room}`}>room {pillager.room}</Link>
                          </div>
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
