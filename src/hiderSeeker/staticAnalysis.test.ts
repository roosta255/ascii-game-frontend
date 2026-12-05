import { describe, it, expect } from 'vitest';

// HS-363: no production code reads a hider's old single server_id. The one
// exception is rack.ts connectedServerIds, the fallback for old views.
const SOURCES = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx', '!/src/**/*.test.ts', '!/src/**/*.test.tsx'], {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;

describe('HS-363: no code reads a hider server_id', () => {
  it('finds no self.server_id and no hider or teammate .server_id read outside rack.ts', () => {
    const files = Object.keys(SOURCES);
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain('/src/hiderSeeker/rack.ts');
    const offenders: string[] = [];
    for (const [file, text] of Object.entries(SOURCES)) {
      if (/\bself\.server_id\b/.test(text)) offenders.push(`${file}: self.server_id`);
      if (file !== '/src/hiderSeeker/rack.ts' && /\b(hider|mate|teammate|member|t)\.server_id\b/.test(text)) {
        offenders.push(`${file}: hider .server_id`);
      }
    }
    expect(offenders).toEqual([]);
  });
});