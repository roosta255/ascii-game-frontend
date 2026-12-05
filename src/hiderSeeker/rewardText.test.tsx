// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { rewardText } from './rewardText';

describe('rewardText', () => {
  it('returns reward points only for a goal with no rewards', () => {
    const goal = {
      reward_amount: 5,
      resource_rewards: undefined
    };
    
    expect(rewardText(goal)).toBe("5");
  });

  it('includes reward modifier title when present', () => {
    const goal = {
      reward_amount: 10,
      reward_modifier: {
        title: "Bonus Points"
      },
      resource_rewards: []
    };
    
    expect(rewardText(goal)).toBe("10 Bonus Points");
  });

  it('handles TEAM distribution correctly', () => {
    const goal = {
      reward_amount: 15,
      resource_rewards: [
        {
          resource: "LOA",
          amount: 2,
          distribution: "TEAM"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("15 TEAM \"LOA 2 for the team\"");
  });

  it('handles COMPLETER distribution correctly', () => {
    const goal = {
      reward_amount: 20,
      resource_rewards: [
        {
          resource: "Cash",
          amount: 30,
          distribution: "COMPLETER"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("20 COMPLETER \"Cash 30 to the player who completes it\"");
  });

  it('handles EACH distribution correctly', () => {
    const goal = {
      reward_amount: 25,
      resource_rewards: [
        {
          resource: "Cash",
          amount: 10,
          distribution: "EACH"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("25 EACH \"Cash 10 to every player\"");
  });

  it('handles SPLIT distribution correctly', () => {
    const goal = {
      reward_amount: 30,
      resource_rewards: [
        {
          resource: "Cash",
          amount: 40,
          distribution: "SPLIT"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("30 SPLIT \"Cash 40 split among all players\"");
  });

  it('handles unknown distribution correctly', () => {
    const goal = {
      reward_amount: 35,
      resource_rewards: [
        {
          resource: "Cash",
          amount: 50,
          distribution: "UNKNOWN"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("35 UNKNOWN \"Cash 50\"");
  });

  it('handles multiple resource rewards in order', () => {
    const goal = {
      reward_amount: 40,
      resource_rewards: [
        {
          resource: "LOA",
          amount: 1,
          distribution: "TEAM"
        },
        {
          resource: "Cash",
          amount: 20,
          distribution: "COMPLETER"
        }
      ]
    };
    
    expect(rewardText(goal)).toBe("40 TEAM \"LOA 1 for the team\" COMPLETER \"Cash 20 to the player who completes it\"");
  });

  it('handles goal with no resource rewards but modifier', () => {
    const goal = {
      reward_amount: 50,
      reward_modifier: {
        title: "Double Points"
      },
      resource_rewards: []
    };
    
    expect(rewardText(goal)).toBe("50 Double Points");
  });

  it('handles goal with no resource rewards and no modifier', () => {
    const goal = {
      reward_amount: 60,
      resource_rewards: [],
      reward_modifier: undefined
    };
    
    expect(rewardText(goal)).toBe("60");
  });
});