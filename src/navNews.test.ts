// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeAsterisks } from './navNews';

const news = (items: Record<string, string[]>, open: string | null = null, options = {}, key = 'k') =>
  [...computeAsterisks(key, items, open, options)];

describe('computeAsterisks (milestone 62b)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('FE-990: the first use counts everything as seen', () => {
    expect(news({ Rooms: ['0', '1'], Goals: ['0'] })).toEqual([]);
    expect(news({ Rooms: ['0', '1'], Goals: ['0'] })).toEqual([]);
  });

  it('FE-990: a new item marks its entry, and only that, until the entry is opened', () => {
    news({ Rooms: ['0'], Goals: ['0'] });
    const later = { Rooms: ['0', '1'], Goals: ['0'] };
    expect(news(later)).toEqual(['Rooms']);
    expect(news(later)).toEqual(['Rooms']); // stays on the next poll
    expect(news(later, 'Goals')).toEqual(['Rooms']); // another entry is open
    expect(news(later, 'Rooms')).toEqual([]);
    expect(news(later)).toEqual([]);
  });

  it('FE-990: an entry that was empty on the first use is marked by its first item', () => {
    news({ Goals: [] });
    expect(news({ Goals: ['0'] })).toEqual(['Goals']);
  });

  it('FE-990: an item that appears while the entry is open is seen', () => {
    news({ Rooms: ['0'] }, 'Rooms');
    expect(news({ Rooms: ['0', '1'] }, 'Rooms')).toEqual([]);
    expect(news({ Rooms: ['0', '1'] })).toEqual([]);
  });

  it('FE-990: an item that comes back is still seen, unless the entry forgets items that are gone', () => {
    const options = { forgetGone: ['Rack'] };
    news({ Rack: ['a', 'b'], Goals: ['a', 'b'] }, null, options);
    expect(news({ Rack: ['a'], Goals: ['a'] }, null, options)).toEqual([]);
    expect(news({ Rack: ['a', 'b'], Goals: ['a', 'b'] }, null, options)).toEqual(['Rack']);
  });

  it('FE-990: storage keys do not affect each other', () => {
    news({ Rooms: ['0'] }, null, {}, 'k1');
    news({ Rooms: ['0', '1'] }, null, {}, 'k2');
    expect(news({ Rooms: ['0', '1'] }, null, {}, 'k1')).toEqual(['Rooms']);
    expect(news({ Rooms: ['0', '1'] }, null, {}, 'k2')).toEqual([]);
  });

  it.each(['{not json', '7', '[]', '{"Rooms":{"0":true}}'])('FE-990: the unreadable value %s is a first use', (value) => {
    localStorage.setItem('k', value);
    expect(news({ Rooms: ['0'] })).toEqual([]);
    expect(news({ Rooms: ['0', '1'] })).toEqual(['Rooms']);
  });

  it('FE-990: a localStorage that throws marks nothing and does not break the page', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('no storage'); });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('no storage'); });
    expect(news({ Rooms: ['0'] })).toEqual([]);
    expect(news({ Rooms: ['0', '1'] })).toEqual([]);
    expect(get).toHaveBeenCalled();
    expect(set).toHaveBeenCalled();
  });
});
