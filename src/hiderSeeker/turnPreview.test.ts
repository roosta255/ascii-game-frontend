// The part of a hider view previewMove reads (milestone 55: no action points).
function viewWith(loa: number) {
  return { self: { loa }, rules: { max_advance_ticks: 16 } };
}

import { describe, it, expect } from 'vitest';
import * as turnPreview from './turnPreview';

describe('turnPreview module', () => {
  describe('previewMove function', () => {
    it('milestone 55: every play takes one tick', () => {
      for (const type of ['BOOST_CPU', 'PAY_GOAL', 'CONFIGURE_SERVER', 'ADD_SERVER', 'CONNECT']) {
        expect(turnPreview.previewMove(viewWith(1), type)).toEqual({
          ticks: 1,
          summary: 'Takes 1 tick. The seeker acts in it.'
        });
      }
    });

    it('ADD_SERVER without LOA cannot be played', () => {
      expect(turnPreview.previewMove(viewWith(0), 'ADD_SERVER')).toEqual({
        ticks: null,
        summary: 'Needs 1 LOA.'
      });
      expect(turnPreview.previewMove(viewWith(0), 'BOOST_CPU').ticks).toBe(1);
    });
  });

  describe('tickCount function', () => {
    it('should format 0 ticks correctly', () => {
      expect(turnPreview.tickCount(0)).toBe('0 ticks');
    });

    it('should format 1 tick correctly', () => {
      expect(turnPreview.tickCount(1)).toBe('1 tick');
    });

    it('should format multiple ticks correctly', () => {
      expect(turnPreview.tickCount(3)).toBe('3 ticks');
    });
  });

  describe('previewPass function', () => {
    it('should create correct preview for 3 ticks', () => {
      const result = turnPreview.previewPass(3);
      expect(result).toEqual({
        ticks: 3,
        summary: 'Advances 3 ticks. The seeker acts each tick.'
      });
    });

    it('should access summary property correctly', () => {
      const result = turnPreview.previewPass(1);
      expect(result.summary).toBe('Advances 1 tick. The seeker acts each tick.');
    });
  });

  describe('describeMoveResult function', () => {
    it('should handle CANCELLED status with non-ACCEPTED rule_outcome', () => {
      const body = {
        status: 'CANCELLED',
        rule_outcome: 'ADVANCE_LIMIT',
        tick: 16,
        ticks_advanced: 1
      };
      const result = turnPreview.describeMoveResult(body);
      expect(result).toEqual([
        'CANCELLED: 1 tick advanced, now tick 16.',
        'Reason: ADVANCE_LIMIT.'
      ]);
    });

    it('should handle REJECTED status', () => {
      const body = {
        status: 'REJECTED',
        rule_outcome: 'REJECTED_INVALID_TARGET',
        tick: 0,
        ticks_advanced: 0
      };
      const result = turnPreview.describeMoveResult(body);
      expect(result).toEqual([
        'REJECTED: 0 ticks advanced, now tick 0.',
        'Reason: REJECTED_INVALID_TARGET.'
      ]);
    });

    it('HSUI-222: APPLIED shows one line and ignores pending fields', () => {
      const body = {
        status: 'APPLIED',
        rule_outcome: 'APPLIED',
        tick: 7,
        ticks_advanced: 2,
        pending_applied: ['mv-3'],
        pending_cancelled: ['mv-4'],
        pending_cancelled_reasons: [{ intent_id: 'mv-4', reason: 'ADVANCE_LIMIT' }]
      };
      const result = turnPreview.describeMoveResult(body);
      expect(result).toEqual([
        'APPLIED: 2 ticks advanced, now tick 7.'
      ]);
    });
  });
});