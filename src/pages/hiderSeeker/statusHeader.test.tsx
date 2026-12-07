// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import { renderAt, stubFetch, MATCH, HIDER_VIEW, PUBLIC_VIEW } from './testSupport';

// The lines between the match's top and the page's own content, in order.
function headerLines(): string[] {
  const first = screen.getByText('T17 — ACTIVE');
  const lines: string[] = [];
  for (let el: Element | null = first; el && el.tagName === 'P'; el = el.nextElementSibling) {
    lines.push(el.textContent ?? '');
  }
  return lines;
}

describe('stacked status header', () => {
  it('FE-410: a hider sees five lines in order', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByText('T17 — ACTIVE');
    expect(headerLines().slice(0, 5)).toEqual([
      'T17 — ACTIVE', 'AP: 6 / 10', 'Connections: 2 / 9 used', 'LOA: 1', 'Connected: S1',
    ]);
  });

  it('FE-410: a hider with no connection sees Connected: none', async () => {
    const view = { ...HIDER_VIEW, self: { ...HIDER_VIEW.self, server_id: null, connected_server_ids: [] } };
    stubFetch({ '/views/hider/latest': view, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByText('T17 — ACTIVE');
    expect(screen.getByText('Connected: none')).toBeTruthy();
    expect(screen.queryByText(/^Connected: S/)).toBeNull();
  });

  it('FE-411: a spectator sees the turn and Watching', async () => {
    stubFetch({ '/views/public/latest': PUBLIC_VIEW, '/matches/m1': MATCH });
    renderAt('dave', '/hs/m1');
    await screen.findByText('T17 — ACTIVE');
    expect(headerLines().slice(0, 2)).toEqual(['T17 — ACTIVE', 'Watching']);
    expect(screen.queryByText(/^AP:/)).toBeNull();
  });

  it('FE-412: no header line forces one long line', async () => {
    stubFetch({ '/views/hider/latest': HIDER_VIEW, '/matches/m1': MATCH });
    renderAt('alice', '/hs/m1');
    await screen.findByText('T17 — ACTIVE');
    for (const text of ['T17 — ACTIVE', 'AP: 6 / 10', 'Connections: 2 / 9 used', 'LOA: 1', 'Connected: S1']) {
      const style = (screen.getByText(text) as HTMLElement).style;
      expect(style.whiteSpace).toBe('');
      expect(style.width).toBe('');
    }
  });
});