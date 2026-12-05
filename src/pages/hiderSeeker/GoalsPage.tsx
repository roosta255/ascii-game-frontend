import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { requirementText, isReady } from "../../hiderSeeker/goals";
import { rewardText } from "../../hiderSeeker/rewardText";
import { apCost } from "../../hiderSeeker/actions";
import { useState } from "react";

export function GoalsPage() {
  const { matchId, view, publicView, client } = useHsMatch();
  
  if (!matchId) {
    return null;
  }
  
  if (publicView) {
    return (
      <div>
        <p>Only hiders in this match can see this page.</p>
      </div>
    );
  }
  
  if (!view) {
    return <p>Loading...</p>;
  }
  
  // Filter goals to only OPEN ones, and at most 16
  const openGoals = view.goals
    .filter((goal: any) => goal.status === 'OPEN')
    .slice(0, 16);
  
  if (openGoals.length === 0) {
    return (
      <HiderOnly>
        <p>Team reward {view.team_reward} / {view.reward_target}</p>
        <p>No open goals.</p>
      </HiderOnly>
    );
  }
  
  const canMove = view.phase === "ACTIVE";
  
  return (
    <HiderOnly>
      <p>Team reward {view.team_reward} / {view.reward_target}</p>
      
      <table>
        <thead>
          <tr>
            <th>Requirements</th>
            <th>Rewards</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {openGoals.map((goal: any) => (
            <tr key={goal.goal_id}>
              <td>
                {/* Requirement text without link */}
                {goal.requirements.map((req: any, index: number) => (
                  <span key={index}>
                    {index > 0 && '; '}
                    {requirementText(req)}
                  </span>
                ))}
              </td>
              <td>{rewardText(goal)}</td>
              <td>
                <button 
                  onClick={async () => {
                    if (canMove && goal.ready && view.self.action_points >= apCost(view, "PAY_GOAL")) {
                      await client.submitMove(matchId, view.self.account, view.revision, "PLAY", { type: "PAY_GOAL", goal_id: goal.goal_id });
                    }
                  }}
                  disabled={!goal.ready || !canMove || view.self.action_points < apCost(view, "PAY_GOAL")}
                >
                  Complete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}