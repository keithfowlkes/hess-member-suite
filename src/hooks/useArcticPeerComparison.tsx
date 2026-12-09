import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { RiskLevel } from '@/lib/arcticSecurity';

export interface PeerMeasure {
  mine: number;
  median: number;
  average: number;
  p25: number;
  p75: number;
  percent_better: number;
  percent_worse: number;
}

export type PeerMeasureKey =
  | 'total' | 'unique_events'
  | 'public_exposure' | 'known_vulnerabilities' | 'suspected_compromise'
  | 'urgency_critical' | 'urgency_high' | 'urgency_medium' | 'urgency_low';

export interface ArcticPeerComparison {
  available: boolean;
  reason?: 'no_data' | 'no_org_data' | 'too_few';
  organization?: string;
  period?: string;
  org_count?: number;
  measures?: Record<PeerMeasureKey, PeerMeasure>;
  risk_levels?: Record<RiskLevel, number>;
  my_risk_level?: RiskLevel;
}

/**
 * Anonymous comparison of one institution with all others in the latest feed period.
 * The database returns combined figures only — no other institution's name or numbers.
 */
export function useArcticPeerComparison(organization: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['arctic-peer-comparison', organization ?? null],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_arctic_peer_comparison', {
        _organization: organization ?? undefined,
      });
      if (error) throw error;
      return data as unknown as ArcticPeerComparison;
    },
    enabled: enabled && !!organization,
    staleTime: 5 * 60 * 1000,
  });
}
