// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { resourceRows } from './playerResources';
import { HIDER_VIEW } from '../pages/hiderSeeker/testSupport';

describe('resourceRows', () => {
  it('returns exactly six objects with correct values for the hider view (milestone 55: no action points)', () => {
    const rows = resourceRows(HIDER_VIEW);
    
    expect(rows).toHaveLength(6);
    
    // Check the exact values as specified in the requirements
    expect(rows[0].value).toBe("1"); // LOA
    expect(rows[1].value).toBe("4"); // Connections available
    expect(rows[2].value).toBe("2"); // Connections in use
    expect(rows[3].value).toBe("3"); // Connections lost
    expect(rows[4].value).toBe("9"); // Connections total
    expect(rows[5].value).toBe("1 / 3"); // Team reward
    expect(rows.map((row) => row.name)).not.toContain("Action points");
    
    // Check that connections lost is never negative (it should be 3 in this case)
    expect(parseInt(rows[3].value)).toBeGreaterThanOrEqual(0);
  });

  it('includes Cash row when self.resources_by_name.CASH exists', () => {
    const viewWithCash = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        resources_by_name: {
          CASH: 150
        }
      }
    };
    
    const rows = resourceRows(viewWithCash);
    
    // Should have 7 rows now (6 + Cash)
    expect(rows).toHaveLength(7);
    
    // Check that the last row is Cash
    expect(rows[6].name).toBe("Cash");
    expect(rows[6].value).toBe("150");
  });

  it('does not include Cash row when self.resources_by_name.CASH does not exist', () => {
    const viewWithoutCash = {
      ...HIDER_VIEW,
      self: {
        ...HIDER_VIEW.self,
        resources_by_name: {}
      }
    };
    
    const rows = resourceRows(viewWithoutCash);
    
    // Should still have 6 rows
    expect(rows).toHaveLength(6);
    
    // Check that the last row is not Cash
    expect(rows[5].name).toBe("Team reward");
  });
});