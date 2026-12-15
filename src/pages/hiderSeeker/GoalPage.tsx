import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { requirementText, requirementStatus } from "../../hiderSeeker/goals";
import { useParams, Link } from "react-router-dom";
import { rewardText } from "../../hiderSeeker/rewardText";
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function GoalPage() {
  const { matchId, view, publicView } = useHsMatch();
  const { goalId } = useParams();
  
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
  
  const goalIdNum = parseInt(goalId || '', 10);
  const goal = view.goals.find((g: any) => g.goal_id === goalIdNum);
  
  if (!goal) {
    return <p>Goal {goalId} not found.</p>;
  }
  
  const requirements = goal.requirements.slice(0, 16); // At most 16 requirements
  
  return (
    <HiderOnly>
      <p>Goal ID: {goal.goal_id}</p>
      <p>Status: {goal.status}</p>
      <p>Rewards: {rewardText(goal)}</p>
      {goal.reward_modifier && (
        <p>
          Completing it turns on the modifier{" "}
          <Link to={`/hs/${matchId}/modifiers`}>{goal.reward_modifier.title}</Link>
        </p>
      )}
      
      {view.completable_goal_id !== null ? (
        <p>Pay goal now completes goal {view.completable_goal_id}</p>
      ) : (
        <p>No goal is ready</p>
      )}
      
      <table style={CARD_TABLE_STYLE}>
        <thead>
          <tr style={CARD_HEAD_ROW_STYLE}>
            <th style={CARD_HEAD_CELL_STYLE}>Requirement</th>
            <th style={CARD_HEAD_CELL_STYLE}>Status</th>
          </tr>
        </thead>
        <tbody>
          {requirements.map((req: any, index: number) => (
            <tr key={index} style={CARD_ROW_STYLE}>
              <td style={CARD_CELL_STYLE}>
                {req.type === 'SERVER_METRIC_THRESHOLD' ? (
                  <Link to={`/hs/${matchId}/servers/${req.server_id}`}>
                    {requirementText(req)}
                  </Link>
                ) : (
                  requirementText(req)
                )}
              </td>
              <td style={CARD_CELL_STYLE}>{requirementStatus(view, req)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}
