// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW } from './hiderSeeker/testSupport';

describe('HiderSeekerPage', () => {
  it('classic route is unreachable', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/classic');
    
    // Should not find any classic-specific text - wait for page to load
    // The classic route should fall back to the wildcard route which shows "No such page"
    expect(await screen.findByText(/No such page/i)).toBeTruthy();
  });
});