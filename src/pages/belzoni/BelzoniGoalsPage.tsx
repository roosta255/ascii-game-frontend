import { BzMatchFrame } from "./BzMatchFrame";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/goals (milestone 6f): the win goal, the loss, and (Belzoni
// milestone 14d) each goal the match has revealed, each in its own box, then
// how many goals are still hidden and when the next one is revealed.
// Belzoni milestone 17d: a hold-goal (kind HOLD) says "hold N <Resource>" and
// "Held v / N".
export default function BelzoniGoalsPage() {
  return (
    <BzMatchFrame>
      {(view) => {
        const meters = view.meters;
        const revealed = view.goals ?? [];
        const hidden = view.hidden_goals ?? 0;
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
          ...revealed.map((goal: any) => ({ key: `goal-${goal.index}`, lines: [
            `Goal ${goal.index}: ${goal.kind === "HOLD" ? "hold" : "deliver"} ${goal.count} ${formatEnumName(goal.resource)}`,
            goal.kind === "HOLD" ? `Held ${goal.held} / ${goal.count}` : `Delivered ${goal.delivered} / ${goal.count}`,
            goal.met ? `Met on turn ${goal.met_turn}` : "Not met yet",
          ] })),
        ];
        const upcoming = hidden === 0
          ? "All goals revealed."
          : `${hidden} more ${hidden === 1 ? "goal" : "goals"}; the next is revealed on turn ${view.next_goal_turn}.`;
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
            <p>{upcoming}</p>
          </>
        );
      }}
    </BzMatchFrame>
  );
}
