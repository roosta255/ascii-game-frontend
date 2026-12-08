// @vitest-environment jsdom
import { expect } from 'vitest';
import {
  HIDER_VIEW_WITH_INTRANET,
  PUBLIC_VIEW_WITH_INTRANET,
  HIDER_VIEW_NO_INTRANET,
  PUBLIC_VIEW_NO_INTRANET
} from './testSupport';

describe('testSupport fixtures verification', () => {
  it('FE-430: HIDER_VIEW_WITH_INTRANET has correct structure', () => {
    // Check that intranet object exists with correct template and arrays
    expect(HIDER_VIEW_WITH_INTRANET.intranet).toEqual({
      template: 'COMMERCE_CLOUD',
      metrics: [
        { name: 'REVENUE', value: 1, min: 1, max: 8 },
        { name: 'THROUGHPUT', value: 1, min: 1, max: 8 },
      ],
      functors: [
        { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, server_ids: [1],
          powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [],
          eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
        { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3, server_ids: [1],
          powered_by: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
          eligible_server_ids: [], feeds: ['THROUGHPUT'] },
      ],
      business_states: ["Customer Crisis", "Rapid Expansion"]
    });

    // Check server 1 has correct intranet fields
    const server1 = HIDER_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 1);
    expect(server1).toEqual({
      server_id: 1,
      lights: { heat: false, errors: true, seeker_connected: true },
      metrics: expect.any(Object),
      history: expect.any(Array),
      type: 'DATABASE',
      traits: ['COMPUTE', 'FAST_DISK'],
      pips: 4,
      pips_used: 2,
      functor_slots: [0, 1]
    });

    // Check servers 0 and 3 have correct intranet fields (no functor slots)
    const server0 = HIDER_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 0);
    expect(server0).toEqual({
      server_id: 0,
      lights: { heat: true, errors: false, seeker_connected: false },
      metrics: null,
      history: null,
      type: 'WEB_SERVER',
      traits: ['COMPUTE', 'FAST_DISK'],
      pips: 3,
      pips_used: 0,
      functor_slots: []
    });

    const server3 = HIDER_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 3);
    expect(server3).toEqual({
      server_id: 3,
      lights: { heat: false, errors: false, seeker_connected: false },
      metrics: null,
      history: null,
      type: 'LOAD_BALANCER',
      traits: ['SECURE'],
      pips: 2,
      pips_used: 0,
      functor_slots: []
    });
  });

  it('FE-430: PUBLIC_VIEW_WITH_INTRANET has correct structure', () => {
    // Check that intranet object exists with correct template and arrays
    expect(PUBLIC_VIEW_WITH_INTRANET.intranet).toEqual({
      template: 'COMMERCE_CLOUD',
      metrics: [
        { name: 'REVENUE', value: 1, min: 1, max: 8 },
        { name: 'THROUGHPUT', value: 1, min: 1, max: 8 },
      ],
      functors: [
        { slot: 0, type: 'ORDER_PROCESSING', on: true, pips: 2, server_ids: [1],
          powered_by: [1], required_traits: ['COMPUTE'], restricted_traits: [],
          eligible_server_ids: [0, 1], feeds: ['REVENUE'] },
        { slot: 1, type: 'PAYMENT_GATEWAY', on: false, pips: 3, server_ids: [1],
          powered_by: [], required_traits: ['SECURE'], restricted_traits: ['PUBLIC_FACING'],
          eligible_server_ids: [], feeds: ['THROUGHPUT'] },
      ],
      business_states: ["Customer Crisis", "Rapid Expansion"]
    });

    // Check server 1 has correct intranet fields
    const server1 = PUBLIC_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 1);
    expect(server1).toEqual({
      server_id: 1,
      lights: { heat: false, errors: false, seeker_connected: false },
      metrics: expect.any(Object),
      history: expect.any(Array),
      type: 'DATABASE',
      traits: ['COMPUTE', 'FAST_DISK'],
      pips: 4,
      pips_used: 2,
      functor_slots: [0, 1]
    });

    // Check servers 0 and 3 have correct intranet fields (no functor slots)
    const server0 = PUBLIC_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 0);
    expect(server0).toEqual({
      server_id: 0,
      lights: { heat: false, errors: false, seeker_connected: false },
      metrics: expect.any(Object),
      history: expect.any(Array),
      type: 'WEB_SERVER',
      traits: ['COMPUTE', 'FAST_DISK'],
      pips: 3,
      pips_used: 0,
      functor_slots: []
    });

    const server3 = PUBLIC_VIEW_WITH_INTRANET.servers.find(s => s.server_id === 3);
    expect(server3).toEqual({
      server_id: 3,
      lights: { heat: false, errors: false, seeker_connected: false },
      metrics: expect.any(Object),
      history: expect.any(Array),
      type: 'LOAD_BALANCER',
      traits: ['SECURE'],
      pips: 2,
      pips_used: 0,
      functor_slots: []
    });
  });

  it('FE-430: HIDER_VIEW_NO_INTRANET has correct structure', () => {
    // Check that intranet is null
    expect(HIDER_VIEW_NO_INTRANET.intranet).toBeNull();

    // Check all servers have null intranet fields
    HIDER_VIEW_NO_INTRANET.servers.forEach(server => {
      expect(server.type).toBeNull();
      expect(server.traits).toBeNull();
      expect(server.pips).toBeNull();
      expect(server.pips_used).toBeNull();
      expect(server.functor_slots).toBeNull();
    });
  });

  it('FE-430: PUBLIC_VIEW_NO_INTRANET has correct structure', () => {
    // Check that intranet is null
    expect(PUBLIC_VIEW_NO_INTRANET.intranet).toBeNull();

    // Check all servers have null intranet fields
    PUBLIC_VIEW_NO_INTRANET.servers.forEach(server => {
      expect(server.type).toBeNull();
      expect(server.traits).toBeNull();
      expect(server.pips).toBeNull();
      expect(server.pips_used).toBeNull();
      expect(server.functor_slots).toBeNull();
    });
  });
});