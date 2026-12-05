import { describe, it, expect } from 'vitest';
import { rewardText, resourceRewardText } from './rewardText';

describe('rewardText (FE-302)', () => {
  it('a goal with no resource rewards lists only its points', () => {
    expect(rewardText({ reward_amount: 1 })).toBe('1 reward point');
    expect(rewardText({ reward_amount: 3, reward_modifier: null, resource_rewards: [] })).toBe('3 reward points');
  });

  it('a reward modifier is listed by its title', () => {
    expect(rewardText({ reward_amount: 1, reward_modifier: { title: 'Overclock' }, resource_rewards: [] }))
      .toBe('1 reward point; Overclock');
  });

  it('TEAM says the team gets it', () => {
    expect(resourceRewardText({ resource: 'LOA', distribution: 'TEAM', amount: 2 })).toBe('LOA +2 for the team');
  });

  it('COMPLETER says the completing player gets it', () => {
    expect(resourceRewardText({ resource: 'CASH', distribution: 'COMPLETER', amount: 20 }))
      .toBe('Cash 20 to the player who completes it');
  });

  it('EACH says every player gets it', () => {
    expect(resourceRewardText({ resource: 'CASH', distribution: 'EACH', amount: 10 })).toBe('Cash 10 to every player');
  });

  it('SPLIT says it is split among all players', () => {
    expect(resourceRewardText({ resource: 'CASH', distribution: 'SPLIT', amount: 30 }))
      .toBe('Cash 30 split among all players');
  });

  it('unknown names are shown as given', () => {
    expect(resourceRewardText({ resource: 'GOLD', distribution: 'RAFFLE', amount: 5 })).toBe('GOLD 5 (RAFFLE)');
  });

  it('lists points, modifier and each resource reward in order', () => {
    expect(rewardText({
      reward_amount: 1,
      reward_modifier: { title: 'Overclock' },
      resource_rewards: [{ resource: 'CONNECTIONS', distribution: 'TEAM', amount: 1 }],
    })).toBe('1 reward point; Overclock; Connections +1 for the team');
  });
});