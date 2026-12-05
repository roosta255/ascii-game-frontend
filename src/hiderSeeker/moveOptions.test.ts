import { describe, it, expect } from 'vitest';
import { buildMoveOptions, goalText } from './moveOptions';

// A hider view with hider 0 on `serverId` (null: disconnected) and servers 0 and 1 active.
function viewOn(serverId: number | null) {
  return {
    self: { 
      hider_id: 0, 
      server_id: serverId,
      connected_server_ids: serverId !== null ? [serverId] : []
    },
    servers: [{ server_id: 0 }, { server_id: 1 }],
  };
}

// A hider view with multiple connections
function viewWithMultipleConnections(connectedServers: number[]) {
  return {
    self: { 
      hider_id: 0, 
      server_id: null, // legacy field (should be ignored)
      connected_server_ids: connectedServers
    },
    servers: [{ server_id: 0 }, { server_id: 1 }, { server_id: 3 }, { server_id: 4 }],
  };
}

describe('moveOptions', () => {
  describe('buildMoveOptions', () => {
    it('HSUI-020 (disconnected): returns correct options when disconnected', () => {
      const result = buildMoveOptions(viewOn(null));
      expect(result).toEqual([
        { label: 'Connect to server 0', intent: { type: 'CONNECT', server_id: 0 } },
        { label: 'Connect to server 1', intent: { type: 'CONNECT', server_id: 1 } },
        { label: 'Add a server (1 LOA)', intent: { type: 'ADD_SERVER' } },
        { label: 'Remove server 0', intent: { type: 'REMOVE_SERVER', server_id: 0 } },
        { label: 'Remove server 1', intent: { type: 'REMOVE_SERVER', server_id: 1 } },
      ]);
    });

    it('HSUI-021 (connected): returns correct options when connected', () => {
      const result = buildMoveOptions(viewOn(1));
      const intents = result.map(option => option.intent);
      
      expect(intents).toEqual([
        { type: 'DISCONNECT', server_id: 1 },
        { type: 'CONFIGURE_SERVER', server_id: 1 },
        { type: 'SUPPRESS_ERROR', server_id: 1 },
        { type: 'BOOST_CPU', server_id: 1 },
        { type: 'ROTATE_ROUTE', server_id: 1 },
        { type: 'PAY_GOAL', server_id: 1 },
        { type: 'ADD_SERVER' },
        { type: 'REMOVE_SERVER', server_id: 0 },
        { type: 'REMOVE_SERVER', server_id: 1 }
      ]);
      
      expect(result[0].label).toBe('Disconnect from server 1');
      expect(result[3].label).toBe('Boost CPU on server 1');
    });

    it('HSUI-021 (connected with multiple connections): returns correct options when connected to multiple servers', () => {
      // Create a view where hider is connected to servers [1,4] and active servers are 0,1,3,4
      const result = buildMoveOptions(viewWithMultipleConnections([1, 4]));
      
      // Should have disconnect options for each connected server (in order they appear in connected_server_ids)
      expect(result[0].label).toBe('Disconnect from server 1');
      expect(result[0].intent).toEqual({ type: 'DISCONNECT', server_id: 1 });
      
      // After disconnect for server 1, we should have actions for server 1
      expect(result[1].label).toBe('Configure server on server 1');
      expect(result[1].intent).toEqual({ type: 'CONFIGURE_SERVER', server_id: 1 });
      
      // Then disconnect for server 4 (after all actions for server 1)
      expect(result[6].label).toBe('Disconnect from server 4');
      expect(result[6].intent).toEqual({ type: 'DISCONNECT', server_id: 4 });
      
      // Should have action options for each connected server
      const actionsForServer1 = result.slice(2, 7); // 5 actions for server 1
      expect(actionsForServer1[0].label).toBe('Configure server on server 1');
      expect(actionsForServer1[0].intent).toEqual({ type: 'CONFIGURE_SERVER', server_id: 1 });
      
      const actionsForServer4 = result.slice(7, 12); // 5 actions for server 4
      expect(actionsForServer4[0].label).toBe('Configure server on server 4');
      expect(actionsForServer4[0].intent).toEqual({ type: 'CONFIGURE_SERVER', server_id: 4 });
      
      // Should have connect options for servers not connected to (0, 3)
      const connectOptions = result.filter(option => option.intent.type === 'CONNECT');
      expect(connectOptions.length).toBe(2);
      expect(connectOptions[0].intent.server_id).toBe(0);
      expect(connectOptions[1].intent.server_id).toBe(3);
    });
  });

  describe('goalText', () => {
    it('HSUI-023 (goal text): returns correct formatted string', () => {
      const goal = {
        goal_id: 2,
        status: 'OPEN',
        reward_amount: 1,
        requirements: [
          { type: 'SERVER_METRIC_THRESHOLD', server_id: 0, metric: 'CPU', threshold: 40 },
          { type: 'ACTIVE_SERVER_COUNT', server_id: null, metric: null, threshold: 3 },
          { type: 'RESOURCE_MIN', server_id: null, metric: null, threshold: 5 }
        ]
      };
      
      const result = goalText(goal);
      expect(result).toBe('Goal 2 (OPEN, reward 1): server 0 CPU >= 40; at least 3 active servers; RESOURCE_MIN 5');
    });
  });
});