// Computes turn previews (every play takes one tick, hider-seeker milestone 55)
// and a readable summary of a move response.
export interface HsRules {
  max_advance_ticks: number;
}

/**
 * Formats the number of ticks into a readable string.
 * 
 * @param ticks - Number of ticks
 * @returns Formatted string like "1 tick" or "3 ticks"
 */
export function tickCount(ticks: number): string {
  return `${ticks} tick${ticks === 1 ? '' : 's'}`;
}

/**
 * Interface for move preview objects.
 */
export interface MovePreview {
  // Ticks the move takes (always 1), or null when it can't be played.
  ticks: number | null;
  summary: string;
}

/**
 * Previews a move: since milestone 55 every play takes exactly one tick
 * (the seeker acts in it) and costs no action points. ADD_SERVER needs 1 LOA.
 *
 * @param view - The hider view object
 * @param intentType - Type of intent to preview
 * @returns Move preview with ticks and summary
 */
export function previewMove(view: any, intentType: string): MovePreview {
  if (intentType === 'ADD_SERVER' && view.self.loa < 1) {
    return { ticks: null, summary: 'Needs 1 LOA.' };
  }
  return { ticks: 1, summary: 'Takes 1 tick. The seeker acts in it.' };
}

/**
 * Creates a preview for passing time.
 * 
 * @param ticks - Number of ticks to advance
 * @returns Move preview with ticks and summary
 */
export function previewPass(ticks: number): MovePreview {
  return {
    ticks,
    summary: `Advances ${tickCount(ticks)}. The seeker acts each tick.`
  };
}

/**
 * Describes the result of a move or pass.
 * 
 * @param body - The move response body
 * @returns Array of human-readable strings describing the result
 */
export function describeMoveResult(body: any): string[] {
  const result: string[] = [];
  
  // First line: status and ticks advanced
  result.push(`${body.status}: ${tickCount(body.ticks_advanced)} advanced, now tick ${body.tick}.`);
  
  // Add reason if needed
  if (body.status === 'REJECTED' || 
      (body.status === 'CANCELLED' && body.rule_outcome !== 'ACCEPTED')) {
    result.push(`Reason: ${body.rule_outcome}.`);
  }
  
  return result;
}