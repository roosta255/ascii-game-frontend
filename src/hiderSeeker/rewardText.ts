export function rewardText(goal: any): string {
  let text = "";
  
  // Start with reward points
  if (goal.reward_amount !== undefined) {
    text += goal.reward_amount.toString();
  }
  
  // Add reward modifier title if exists
  if (goal.reward_modifier && goal.reward_modifier.title) {
    if (text) text += " ";
    text += goal.reward_modifier.title;
  }
  
  // Add resource rewards
  if (goal.resource_rewards && Array.isArray(goal.resource_rewards)) {
    for (const reward of goal.resource_rewards) {
      if (text) text += " ";
      
      let distribution = "";
      switch (reward.distribution) {
        case "TEAM":
          distribution = `TEAM "${reward.resource} ${reward.amount} for the team"`;
          break;
        case "COMPLETER":
          distribution = `COMPLETER "${reward.resource} ${reward.amount} to the player who completes it"`;
          break;
        case "EACH":
          distribution = `EACH "${reward.resource} ${reward.amount} to every player"`;
          break;
        case "SPLIT":
          distribution = `SPLIT "${reward.resource} ${reward.amount} split among all players"`;
          break;
        default:
          // Unknown distribution, show as given
          distribution = `${reward.distribution} "${reward.resource} ${reward.amount}"`;
      }
      
      text += distribution;
    }
  }
  
  return text;
}