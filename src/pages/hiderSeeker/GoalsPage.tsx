import { availableText } from "../../hiderSeeker/available";
import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { requirementText } from "../../hiderSeeker/goals";
import { rewardText } from "../../hiderSeeker/rewardText";
import { apCost } from "../../hiderSeeker/actions";
import { moveBlockedReason } from "../../hiderSeeker/statusLine";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function GoalsPage() {
  const { matchId, view, publicView, client, run } = useHsMatch();
  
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
  
  // FE-301: Complete works only on a ready goal, while the viewer may move
  // and can pay PAY_GOAL's AP.
  const canPay = moveBlockedReason(view) === null && view.self.action_points >= apCost(view, "PAY_GOAL");
  
  return (
    <HiderOnly>
      <p>Team reward {view.team_reward} / {view.reward_target}</p>
      
      <table style={CARD_TABLE_STYLE}>
        <thead>
          <tr style={CARD_HEAD_ROW_STYLE}>
            <th style={CARD_HEAD_CELL_STYLE}>Requirements</th>
            <th style={CARD_HEAD_CELL_STYLE}>Rewards</th>
            <th style={CARD_HEAD_CELL_STYLE}></th>
          </tr>
        </thead>
        <tbody>
          {openGoals.map((goal: any) => (
            <tr key={goal.goal_id} style={CARD_ROW_STYLE}>
              <td style={CARD_CELL_STYLE}>
                {/* Requirement text without link */}
                {goal.requirements.map((req: any, index: number) => (
                  <span key={index}>
                    {index > 0 && '; '}
                    {requirementText(req)}
                  </span>
                ))}
              </td>
              <td style={CARD_CELL_STYLE}>{rewardText(goal)}</td>
              <td style={CARD_CELL_STYLE}>
                <button
                  disabled={!goal.ready || !canPay}
                  onClick={() => run(() => client.submitMove(matchId, view.self.account, view.revision, "PLAY",
                    { type: "PAY_GOAL", goal_id: goal.goal_id }))}
                >
                  Complete ({availableText(view, ["ACTION_POINTS"])})
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}