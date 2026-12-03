// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { resourceRows } from './playerResources';
import { HIDER_VIEW } from '../pages/hiderSeeker/testSupport';

describe('team LOA', () => {
  it('HSUI-260: the LOA row says the team shares it and starts with 4', () => {
    const loa = resourceRows(HIDER_VIEW).find((row) => row.name === 'LOA');
    expect(loa).toEqual({
      name: 'LOA',
      value: '1',
      limit: 'shared by team, starts at 4, never regenerates',
      spentBy: 'adding or removing a server',
    });
  });
});
