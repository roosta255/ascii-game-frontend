import { formatEnumName } from '../functions/formatEnumName';

export function siteLine(view: any): string {
  if (!view.site) return '';
  
  const { biome, conditions, daylight } = view.site;
  const formattedBiome = formatEnumName(biome);
  
  const parts: string[] = [];
  
  // Add biome
  parts.push(`Dig site: ${formattedBiome}`);
  
  // Add conditions if any
  if (conditions && conditions.length > 0) {
    const formattedConditions = conditions.map((c: string) => formatEnumName(c));
    parts.push(formattedConditions.join(', '));
  }
  
  // Add daylight info
  if (daylight === false) {
    parts.push('no daylight');
  }
  
  return parts.join(' · ');
}

export function finishedText(view: any): string {
  if (view.phase !== 'COMPLETE') return '';
  
  if (view.outcome !== 'NONE') {
    // Use formatEnumName to get proper case for outcome
    const formattedOutcome = formatEnumName(view.outcome);
    return `The match is over: ${formattedOutcome}. No more actions.`;
  }
  
  return 'The match is over. No more actions.';
}