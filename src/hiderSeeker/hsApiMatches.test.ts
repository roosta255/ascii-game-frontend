import { describe, it, expect } from 'vitest';
import { createHsClient } from './hsApi';

interface Call { url: string; init?: RequestInit; }

function fakeFetch(status: number, body: string) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(body, { status });
  };
  return { calls, fetchFn };
}

describe('hsApi match list and leave', () => {
  it('HSUI-257: listMatches gets the matches endpoint with the account', async () => {
    const { calls, fetchFn } = fakeFetch(200, '{"matches":[]}');

    const result = await createHsClient('http://api', fetchFn, () => 'key-1').listMatches('al ice');

    expect(calls[0].url).toBe('http://api/api/v1/matches?account=al%20ice');
    expect(calls[0].init?.method ?? 'GET').toBe('GET');
    expect(result).toEqual({ status: 200, body: { matches: [] }, etag: null });
  });

  it('HSUI-258: leaveMatch posts account, expected revision and idempotency key', async () => {
    const { calls, fetchFn } = fakeFetch(200, '{"hider_id":0,"revision":5}');

    const result = await createHsClient('http://api', fetchFn, () => 'key-1').leaveMatch('m1', 'alice', 4);

    expect(calls[0].url).toBe('http://api/api/v1/matches/m1/leave');
    expect(calls[0].init?.method).toBe('POST');
    expect(JSON.parse(calls[0].init?.body as string)).toEqual({
      account: 'alice', expected_revision: 4, idempotency_key: 'key-1',
    });
    expect(result.body).toEqual({ hider_id: 0, revision: 5 });
  });
});
