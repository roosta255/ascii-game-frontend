import { describe, it, expect } from 'vitest';
import { matchJson } from './matchJson';
import { MATCH, HIDER_VIEW } from '../pages/hiderSeeker/testSupport';

describe('matchJson', () => {
  it('HSUI-230: returns pretty-printed JSON with match and view keys in correct order', () => {
    const result = matchJson({ match_id: 'm1' }, { tick: 17 });
    expect(result).toBe(
      '{\n  "match": {\n    "match_id": "m1"\n  },\n  "view": {\n    "tick": 17\n  }\n}'
    );
  });

  it('HSUI-230: parses to expected objects', () => {
    const result = matchJson(MATCH, HIDER_VIEW);
    const parsed = JSON.parse(result);
    expect(parsed).toEqual({ match: MATCH, view: HIDER_VIEW });
  });
});