import { BzMatchFrame } from "./BzMatchFrame";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";

// /bz/<id>/goals (milestone 6f): the win goal, the loss, and (Belzoni
// milestone 14d) each goal the match has revealed, each in its own box, then
// how many goals are still hidden and when the next one is revealed.
// Belzoni milestone 17d: a hold-goal (kind HOLD) says "hold N <Resource>" and
// "Held v / N".
// Belzoni milestone 20d: a find-goal (FIND) says "find N more <Resource>" and
// "Found f / N"; a hold-goal with hold_max says "hold N-M <Resource>" and
// "Held v (N-M)"; a timed hold-goal adds "Turns in range left: r / t"; a goal
// with reward_resources adds "Reward: 5 Cash + 2 Torch".
export function goalLines(goal: any): string[] {
  const resource = formatEnumName(goal.resource);
  const range = goal.hold_max != null ? `${goal.count}-${goal.hold_max}` : `${goal.count}`;
  const lines: string[] = [];
  if (goal.kind === "FIND") {
    lines.push(`Goal ${goal.index}: find ${goal.count} more ${resource}`, `Found ${goal.found} / ${goal.count}`);
  } else if (goal.kind === "HOLD") {
    lines.push(`Goal ${goal.index}: hold ${range} ${resource}`,
      goal.hold_max != null ? `Held ${goal.held} (${range})` : `Held ${goal.held} / ${goal.count}`);
    if (goal.hold_turns != null) lines.push(`Turns in range left: ${goal.remaining} / ${goal.hold_turns}`);
  } else {
    lines.push(`Goal ${goal.index}: deliver ${goal.count} ${resource}`, `Delivered ${goal.delivered} / ${goal.count}`);
  }
  
  // Add faction line if present
  if (goal.faction) {
    lines.unshift(`For ${goal.faction.title ?? goal.faction}`);
  }
  
  // Add extras line if present
  if (goal.extras && goal.extras.length > 0) {
    const extraLines = goal.extras.map((extra: any) => 
      `${extra.amount} ${extra.name}${!extra.met ? ' (missing)' : ''}`
    ).join(' + ');
    lines.push(`Also needs: ${extraLines}`);
  }
  
  // Add reward line if present
  const rewards = goal.reward_resources ?? [];
  if (rewards.length > 0 || goal.rewards?.length > 0) {
    const allRewards = [
      ...rewards.map((r: any) => `${r.amount} ${formatEnumName(r.resource)}`),
      ...(goal.rewards || []).map((r: any) => `${r.amount} ${r.title ?? r.name}`)
    ].join(' + ');
    lines.push(`Reward: ${allRewards}`);
  }
  
  lines.push(goal.met ? `Met on turn ${goal.met_turn}` : "Not met yet");
  return lines;
}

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
          ...revealed.map((goal: any) => ({ key: `goal-${goal.index}`, lines: goalLines(goal) })),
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
            
            {/* Render Factions table if factions exist */}
            {view.factions && view.factions.length > 0 && (
              <>
                <h3>Factions</h3>
                <table aria-label="Factions">
                  <thead>
                    <tr>
                      <th>Faction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.factions.map((faction: any, index: number) => (
                      <tr key={index}>
                        <td>
                          <div data-testid="faction-card" style={CARD_STYLE}>
                            <div>{faction.title}</div>
                            <div>{faction.text}</div>
                            <div>Favor: 3</div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </>
        );
      }}
    </BzMatchFrame>
  );
}
