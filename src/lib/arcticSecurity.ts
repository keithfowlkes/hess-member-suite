// Shared rules for the Arctic Security Monitoring views.

export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';

// Highest total event count for each level; above the last one is Critical.
// public.get_arctic_peer_comparison() uses the same numbers; change both together.
export const RISK_LEVEL_THRESHOLDS = { Low: 10, Medium: 100, High: 200 } as const;

export function getRiskLevel(total: number): RiskLevel {
  if (total <= RISK_LEVEL_THRESHOLDS.Low) return 'Low';
  if (total <= RISK_LEVEL_THRESHOLDS.Medium) return 'Medium';
  if (total <= RISK_LEVEL_THRESHOLDS.High) return 'High';
  return 'Critical';
}

export type StandingTone = 'good' | 'middle' | 'attention';

export interface PeerStanding {
  label: string;
  tone: StandingTone;
  /** 0–100: share of other institutions with fewer events (ties split evenly). */
  position: number;
}

/**
 * How one institution's count compares with the others.
 * percentBetter = share of other institutions with MORE events than this one;
 * percentWorse = share with FEWER. Fewer events is better.
 */
export function peerStanding(mine: number, percentBetter: number, percentWorse: number): PeerStanding {
  const ties = Math.max(0, 100 - percentBetter - percentWorse);
  const position = Math.min(100, Math.max(0, percentWorse + ties / 2));
  if (mine === 0) return { label: 'No events', tone: 'good', position };
  const score = 100 - position;
  const tone: StandingTone = score >= 67 ? 'good' : score >= 34 ? 'middle' : 'attention';
  if (percentBetter === 0 && percentWorse === 0) return { label: 'Same as others', tone, position };
  if (percentBetter >= percentWorse) return { label: `Better than ${Math.round(percentBetter)}%`, tone, position };
  return { label: `More events than ${Math.round(percentWorse)}%`, tone, position };
}
