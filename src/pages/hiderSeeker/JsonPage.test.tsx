// @vitest-environment jsdom
import { screen, fireEvent } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';
import { matchJson } from '../../hiderSeeker/matchJson';

describe('JsonPage', () => {
  it('HSUI-231: renders correctly for a hider view', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    const { container } = renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    expect(container.querySelector('pre')?.textContent).toBe(matchJson(MATCH, HIDER_VIEW));
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
    expect(screen.queryAllByRole('table').length).toBe(0);
    // No status message before first click
    expect(screen.queryByText('Copied.')).toBeNull();
    expect(screen.queryByText('Copy failed: select the text and copy it by hand.')).toBeNull();
  });

  it('HSUI-232: renders correctly for a spectator view', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    const { container } = renderAt('dave', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    
    expect(container.querySelector('pre')?.textContent).toBe(matchJson(MATCH, PUBLIC_VIEW));
  });

  it('HSUI-233: copy button writes JSON to clipboard and shows status messages', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    
    // Mock clipboard API for success case
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true
    });
    
    const { container } = renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    const copyButton = screen.getByRole('button', { name: 'Copy' });
    fireEvent.click(copyButton);
    
    // Verify clipboard was called
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(matchJson(MATCH, HIDER_VIEW));
    
    // Verify status message appears
    expect(await screen.findByText('Copied.')).toBeTruthy();
  });

  it('HSUI-233: copy button shows error message when clipboard fails', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    
    // Mock clipboard API for failure case
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true
    });
    
    const { container } = renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    const copyButton = screen.getByRole('button', { name: 'Copy' });
    fireEvent.click(copyButton);
    
    // Verify error message appears
    expect(await screen.findByText('Copy failed: select the text and copy it by hand.')).toBeTruthy();
  });

  it('HSUI-234: menu contains JSON link for both hider and spectator', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    // Check that Navigation heading exists
    expect(screen.getByText('Navigation:')).toBeTruthy();
    
    // Check that JSON link exists for hider (in the ul/li structure)
    const jsonLink = screen.getByRole('link', { name: 'Json' });
    expect(jsonLink.getAttribute('href')).toBe('/hs/m1/json');
  });

  it('HSUI-234: menu contains JSON link for spectator', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('Watching')).toBeTruthy();
    
    // Check that Navigation heading exists
    expect(screen.getByText('Navigation:')).toBeTruthy();
    
    // Check that JSON link exists for spectator (in the ul/li structure)
    const jsonLink = screen.getByRole('link', { name: 'Json' });
    expect(jsonLink.getAttribute('href')).toBe('/hs/m1/json');
  });

  it('HSUI-236: page does not display any trace information', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    // Check that no element contains "trace" (case-insensitive)
    const allElements = document.querySelectorAll('*');
    for (const element of allElements) {
      const text = element.textContent || '';
      expect(text.toLowerCase()).not.toContain('trace');
    }
  });

  it('HSUI-237: page renders zero table elements', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1/json');
    
    // Check that the new stacked header lines are present
    expect(await screen.findByText('T17 - ACTIVE')).toBeTruthy();
    expect(screen.getByText('AP: 6 / 10')).toBeTruthy();
    expect(screen.getByText('Connections: 2 / 9 used')).toBeTruthy();
    expect(screen.getByText('LOA: 1')).toBeTruthy();
    expect(screen.getByText('Connected: S1')).toBeTruthy();
    
    // Verify no tables are rendered
    expect(screen.queryAllByRole('table').length).toBe(0);
  });
});