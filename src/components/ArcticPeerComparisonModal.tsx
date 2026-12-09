import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useEffect, useState } from 'react';
import { FileDown, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { downloadArcticPeerComparisonPdf, preloadArcticPeerReportAssets } from '@/utils/generateArcticPeerComparisonPdf';
import { cn } from '@/lib/utils';
import { peerStanding, type RiskLevel, type StandingTone } from '@/lib/arcticSecurity';
import {
  useArcticPeerComparison, type PeerMeasure, type PeerMeasureKey,
} from '@/hooks/useArcticPeerComparison';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization: string | null | undefined;
}

const MEASURES: { key: PeerMeasureKey; label: string; hideWhenEmpty?: boolean }[] = [
  { key: 'total', label: 'Total events' },
  { key: 'unique_events', label: 'Unique events' },
  { key: 'public_exposure', label: 'Public exposure events' },
  { key: 'known_vulnerabilities', label: 'Known vulnerabilities events' },
  { key: 'suspected_compromise', label: 'Suspected compromise events' },
  { key: 'urgency_critical', label: 'Critical urgency events', hideWhenEmpty: true },
  { key: 'urgency_high', label: 'High urgency events' },
  { key: 'urgency_medium', label: 'Medium urgency events' },
  { key: 'urgency_low', label: 'Low urgency events' },
];

const RISK_LEVELS: RiskLevel[] = ['Low', 'Medium', 'High', 'Critical'];

// Same status colours the rest of the Arctic Security tab uses.
const TONE_BADGE: Record<StandingTone, string> = {
  good: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  middle: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  attention: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};
const TONE_DOT: Record<StandingTone, string> = {
  good: 'bg-green-500', middle: 'bg-yellow-500', attention: 'bg-red-500',
};
const RISK_BADGE: Record<RiskLevel, string> = {
  Low: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  Medium: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  High: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  Critical: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
};

function formatPeriod(period?: string | null): string {
  if (!period) return '';
  const [year, month] = period.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  if (Number.isNaN(date.getTime())) return period;
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

const num = (value: number) =>
  Number(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 1 });

function summarySentence(total: PeerMeasure): string {
  if (total.mine === 0) return 'Your institution has no security events recorded this period.';
  if (total.percent_better >= total.percent_worse) {
    return `Your institution has fewer security events than ${Math.round(total.percent_better)}% of the other institutions this period.`;
  }
  return `Your institution has more security events than ${Math.round(total.percent_worse)}% of the other institutions this period.`;
}

function PositionBar({ label, measure }: { label: string; measure: PeerMeasure }) {
  const standing = peerStanding(measure.mine, measure.percent_better, measure.percent_worse);
  return (
    <div className="rounded-md border p-3" data-testid={`position-${label}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground">
          Yours: <span className="font-semibold text-foreground">{num(measure.mine)}</span>
        </span>
      </div>
      <div className="relative mt-4 mb-1 h-3">
        <div className="flex h-3 overflow-hidden rounded-full">
          <div className="w-1/4 bg-green-500/50" />
          <div className="w-1/2 bg-yellow-500/50" />
          <div className="w-1/4 bg-red-500/50" />
        </div>
        <div
          className="absolute -top-1.5 h-6 w-1 -translate-x-1/2 rounded bg-foreground"
          style={{ left: `${standing.position}%` }}
          aria-label={`Your institution: ${standing.label}`}
        />
      </div>
      <div className="relative h-4 text-[11px] text-muted-foreground">
        <span className="absolute left-0">Fewest</span>
        <span className="absolute left-1/4 -translate-x-1/2">{num(measure.p25)}</span>
        <span className="absolute left-1/2 -translate-x-1/2">{num(measure.median)}</span>
        <span className="absolute left-3/4 -translate-x-1/2">{num(measure.p75)}</span>
        <span className="absolute right-0">Most</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        A quarter of institutions have {num(measure.p25)} or fewer, half have {num(measure.median)} or fewer,
        and three quarters have {num(measure.p75)} or fewer.
      </p>
    </div>
  );
}

export function ArcticPeerComparisonModal({ open, onOpenChange, organization }: Props) {
  const { data, isLoading, isError } = useArcticPeerComparison(organization, open);
  const measures = data?.measures;
  const others = Math.max(0, (data?.org_count ?? 0) - 1);
  const [downloading, setDownloading] = useState(false);

  // Fonts and logo are fetched as soon as the comparison is on screen, so the click downloads at once.
  useEffect(() => {
    if (open && data?.available) void preloadArcticPeerReportAssets();
  }, [open, data?.available]);

  const handleDownload = async () => {
    if (!data?.available) return;
    setDownloading(true);
    try {
      await downloadArcticPeerComparisonPdf(data);
    } catch (error) {
      console.error('Peer comparison PDF failed', error);
      toast.error('The PDF report could not be created. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>How your institution compares</DialogTitle>
          <DialogDescription>
            {data?.available
              ? `${data.organization} · ${formatPeriod(data.period)} · compared with ${others.toLocaleString()} other HESS institutions`
              : 'An anonymous comparison with other HESS institutions in the Arctic Security feed.'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading comparison…
          </div>
        ) : isError || !data ? (
          <p className="py-6 text-sm text-destructive">
            The comparison could not be loaded. Please try again in a moment.
          </p>
        ) : !data.available || !measures ? (
          <p className="py-6 text-sm text-muted-foreground">
            {data.reason === 'too_few'
              ? 'Not enough institutions to compare this period.'
              : 'There is no security data for your institution in the current period, so there is nothing to compare yet.'}
          </p>
        ) : (
          <div className="space-y-5 min-w-0">
            <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/30 px-4 py-3">
              <p className="min-w-0 flex-1 basis-64 text-sm font-medium text-foreground">
                {summarySentence(measures.total)}
              </p>
              <Button size="sm" onClick={handleDownload} disabled={downloading}>
                {downloading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileDown className="h-4 w-4 mr-1.5" />}
                Download PDF report
              </Button>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Measure</TableHead>
                    <TableHead className="text-right">Your institution</TableHead>
                    <TableHead className="text-right">Typical institution (median)</TableHead>
                    <TableHead className="text-right">Average</TableHead>
                    <TableHead>Your standing</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {MEASURES.map(({ key, label, hideWhenEmpty }) => {
                    const m = measures[key];
                    if (!m) return null;
                    if (hideWhenEmpty && m.mine === 0 && m.average === 0) return null;
                    const standing = peerStanding(m.mine, m.percent_better, m.percent_worse);
                    return (
                      <TableRow key={key}>
                        <TableCell className="font-medium">{label}</TableCell>
                        <TableCell className="text-right font-semibold">{num(m.mine)}</TableCell>
                        <TableCell className="text-right">{num(m.median)}</TableCell>
                        <TableCell className="text-right">{num(m.average)}</TableCell>
                        <TableCell>
                          <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', TONE_BADGE[standing.tone])}>
                            <span className={cn('h-2 w-2 rounded-full', TONE_DOT[standing.tone])} />
                            {standing.label}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <PositionBar label="Total events" measure={measures.total} />
              <PositionBar label="Unique events" measure={measures.unique_events} />
            </div>

            {data.risk_levels && (
              <div>
                <h3 className="mb-2 text-sm font-semibold text-foreground">Risk level across all institutions</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {RISK_LEVELS.map((level) => {
                    const isMine = data.my_risk_level === level;
                    return (
                      <div
                        key={level}
                        className={cn('rounded-md border p-3 text-center', isMine && 'border-primary ring-2 ring-primary/40')}
                      >
                        <span className={cn('inline-block rounded-full px-2 py-0.5 text-xs font-semibold', RISK_BADGE[level])}>
                          {level}
                        </span>
                        <div className="mt-1 text-xl font-bold text-foreground">
                          {(data.risk_levels?.[level] ?? 0).toLocaleString()}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {isMine ? 'institutions, including yours' : 'institutions'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="flex items-start gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                Other institutions are shown only as combined, anonymous figures. No other institution's name or
                individual numbers are shown, and your institution's figures are not shown to other members by name.
              </span>
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
