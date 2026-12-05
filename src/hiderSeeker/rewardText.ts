// FE-302: a goal's rewards as the text shown in the Goals table and on the
// goal page. Resource and distribution names come from the view
// (Resource.enum names and TEAM / COMPLETER / EACH / SPLIT); a name this
// table doesn't know is shown as given.

const RESOURCE_LABELS: Record<string, string> = {
  ACTION_POINTS: "AP",
  LOA: "LOA",
  CONNECTIONS: "Connections",
  CASH: "Cash",
};

export interface ResourceReward {
  resource: string;
  distribution: string;
  amount: number;
}

export function resourceLabel(name: string): string {
  return RESOURCE_LABELS[name] ?? name;
}

/** One resource reward, saying who gets it. */
export function resourceRewardText(reward: ResourceReward): string {
  const name = resourceLabel(reward.resource);
  switch (reward.distribution) {
    case "TEAM":
      return `${name} +${reward.amount} for the team`;
    case "COMPLETER":
      return `${name} ${reward.amount} to the player who completes it`;
    case "EACH":
      return `${name} ${reward.amount} to every player`;
    case "SPLIT":
      return `${name} ${reward.amount} split among all players`;
    default:
      return `${name} ${reward.amount} (${reward.distribution})`;
  }
}

/** Each reward of a goal: points, then the modifier's title, then each resource reward. */
export function rewardParts(goal: {
  reward_amount: number;
  reward_modifier?: { title: string } | null;
  resource_rewards?: ResourceReward[];
}): string[] {
  const parts = [`${goal.reward_amount} reward ${goal.reward_amount === 1 ? "point" : "points"}`];
  if (goal.reward_modifier?.title) {
    parts.push(goal.reward_modifier.title);
  }
  for (const reward of goal.resource_rewards ?? []) {
    parts.push(resourceRewardText(reward));
  }
  return parts;
}

export function rewardText(goal: Parameters<typeof rewardParts>[0]): string {
  return rewardParts(goal).join("; ");
}