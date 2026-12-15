import { BzMatchFrame } from "./BzMatchFrame";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/goals (milestone 6f): the win goal, the loss, and each loot
// resource that counts toward the goal, each in its own box.
export default function BelzoniGoalsPage() {
  return (
    <BzMatchFrame>
      {(view, ruleset) => {
        const meters = view.meters;
        const loot = (ruleset?.resources ?? []).filter((r: any) => r.objective_value > 0);
        const goals = [
          { key: "win", lines: [
            "Win: pillage the tomb",
            `Objective ${meters.objective} / ${meters.objective_threshold}`,
            "Reaching it ends the match: Pillaged.",
          ] },
          { key: "loss", lines: [
            "Loss: forfeit the tomb",
            `Forfeit ${meters.forfeit} / ${meters.forfeit_threshold}`,
            "Reaching it ends the match: Forfeited.",
          ] },
          ...loot.map((r: any) => ({ key: r.name, lines: [
            `Loot: ${formatEnumName(r.name)}`,
            `Worth ${r.objective_value} objective each`,
            `In the depot: ${view.team.owned[r.name] ?? 0}`,
          ] })),
        ];
        return (
          <>
            <h3>Goals</h3>
            {view.phase === "COMPLETE" && <p>The match is over: {formatEnumName(view.outcome)}.</p>}
            <table aria-label="Goals">
              <thead>
                <tr>
                  <th>Goal</th>
                </tr>
              </thead>
              <tbody>
                {goals.map((goal) => (
                  <tr key={goal.key}>
                    <td>
                      <div data-testid="goal-card" style={CARD_STYLE}>
                        {goal.lines.map((line: string, index: number) => <div key={index}>{line}</div>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        );
      }}
    </BzMatchFrame>
  );
}
