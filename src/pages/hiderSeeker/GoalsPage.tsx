import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { HiderOnly } from "./HsLayout";
import { requirementText, isReady } from "../../hiderSeeker/goals";
import { Link } from "react-router-dom";

export function GoalsPage() {
  const { matchId, view, publicView } = useHsMatch();
  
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
  
  return (
    <HiderOnly>
      <p>Team reward {view.team_reward} / {view.reward_target}</p>
      
      <table>
        <thead>
          <tr>
            <th>Requirements</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {openGoals.map((goal: any) => (
            <tr key={goal.goal_id}>
              <td>
                <Link to={`/hs/${matchId}/goals/${goal.goal_id}`}>
                  {goal.requirements.map((req: any, index: number) => (
                    <span key={index}>
                      {index > 0 && '; '}
                      {requirementText(req)}
                    </span>
                  ))}
                </Link>
              </td>
              <td>{isReady(view, goal) && 'READY'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </HiderOnly>
  );
}