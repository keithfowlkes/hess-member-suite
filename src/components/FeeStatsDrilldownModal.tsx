import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2, Search } from 'lucide-react';

interface OrgRow {
  id: string;
  name: string;
  membership_status?: string;
  annual_fee_amount?: number;
  membership_end_date?: string;
  email?: string;
  city?: string;
  state?: string;
  has_paid_invoice?: boolean;
}

interface SummaryStat {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}

export interface FeeStatsDrilldownContentProps {
  title: string;
  description?: string;
  organizations: OrgRow[];
  summary?: SummaryStat[];
  amountLabel?: string;
  getAmount?: (org: OrgRow) => number | null | undefined;
  showPaymentStatus?: boolean;
}

interface FeeStatsDrilldownModalProps extends FeeStatsDrilldownContentProps {
  isOpen: boolean;
  onClose: () => void;
}

const toneClasses: Record<string, string> = {
  default: 'bg-muted/40 text-foreground border-border',
  success: 'bg-primary/5 text-primary border-primary/20',
  warning: 'bg-secondary/30 text-foreground border-secondary',
  danger: 'bg-destructive/10 text-destructive border-destructive/20',
};

export function FeeStatsDrilldownContent({
  title,
  description,
  organizations,
  summary,
  amountLabel = 'Annual Fee',
  getAmount,
  showPaymentStatus = false,
}: FeeStatsDrilldownContentProps) {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
  const sorted = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return organizations
      .filter((org) => !normalizedSearch || org.name.toLowerCase().includes(normalizedSearch))
      .filter((org) => {
        if (!showPaymentStatus || paymentFilter === 'all') return true;
        return paymentFilter === 'paid' ? org.has_paid_invoice === true : org.has_paid_invoice !== true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [organizations, paymentFilter, search, showPaymentStatus]);

  return (
    <div className="min-w-0">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold leading-none tracking-tight">
          <Building2 className="h-5 w-5" />
          {title} ({sorted.length}{sorted.length !== organizations.length ? ` of ${organizations.length}` : ''})
        </h2>
        {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
      </div>

      {summary && summary.length > 0 && (() => {
        const total = organizations.length;
        const paidCount = organizations.filter((organization) => organization.has_paid_invoice === true).length;
        const unpaidCount = total - paidCount;
        const percent = (count: number) => (total > 0 ? Math.round((count / total) * 1000) / 10 : 0);

        return (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summary.map((stat) => {
              let note: string | null = null;
              if (showPaymentStatus && /paid revenue/i.test(stat.label)) {
                note = `${percent(paidCount)}% of organizations paid (${paidCount} of ${total})`;
              } else if (showPaymentStatus && /outstanding/i.test(stat.label)) {
                note = `${percent(unpaidCount)}% of organizations outstanding (${unpaidCount} of ${total})`;
              }

              return (
                <div key={stat.label} className={`rounded-md border p-4 ${toneClasses[stat.tone || 'default']}`}>
                  <div className="text-xs font-medium opacity-80">{stat.label}</div>
                  <div className="text-2xl font-bold">{stat.value}</div>
                  {note && <div className="mt-1 text-xs font-medium opacity-90">{note}</div>}
                </div>
              );
            })}
          </div>
        );
      })()}

      {showPaymentStatus && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search organizations"
              className="pl-9"
            />
          </div>
          <Select value={paymentFilter} onValueChange={(value: 'all' | 'paid' | 'unpaid') => setPaymentFilter(value)}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Filter by dues status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All dues statuses</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="unpaid">Not Paid</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div
        className="mt-4 h-[55vh] overflow-auto overscroll-contain pr-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        data-testid="fee-organization-list"
        role="region"
        aria-label="Revenue organizations"
        tabIndex={0}
      >
        {sorted.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <Building2 className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p>{search || paymentFilter !== 'all' ? 'No organizations match your search or filter.' : 'No organizations to display.'}</p>
          </div>
        ) : (
          <div className="min-w-[640px]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b bg-background text-left">
                <tr>
                  <th className="py-2 pr-2">Organization</th>
                  {showPaymentStatus && <th className="py-2 pr-2">Dues Status</th>}
                  <th className="py-2 pr-2">Membership Status</th>
                  <th className="py-2 pr-2 text-right">{amountLabel}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((organization) => {
                  const amount = getAmount ? getAmount(organization) : organization.annual_fee_amount;
                  return (
                    <tr key={organization.id} className="border-b last:border-0">
                      <td className="py-2 pr-2">
                        <div className="font-medium text-foreground">{organization.name}</div>
                        {(organization.city || organization.state) && (
                          <div className="text-xs text-muted-foreground">
                            {[organization.city, organization.state].filter(Boolean).join(', ')}
                          </div>
                        )}
                      </td>
                      {showPaymentStatus && (
                        <td className="py-2 pr-2">
                          <Badge variant={organization.has_paid_invoice ? 'default' : 'outline'}>
                            {organization.has_paid_invoice ? 'Paid' : 'Not Paid'}
                          </Badge>
                        </td>
                      )}
                      <td className="py-2 pr-2">
                        <Badge variant="secondary" className="capitalize">
                          {organization.membership_status || 'unknown'}
                        </Badge>
                      </td>
                      <td className="py-2 pr-2 text-right tabular-nums">
                        {amount != null ? `$${Number(amount).toLocaleString()}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function FeeStatsDrilldownModal({ isOpen, onClose, ...contentProps }: FeeStatsDrilldownModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="sr-only">{contentProps.title}</DialogTitle>
        </DialogHeader>
        <FeeStatsDrilldownContent {...contentProps} />
      </DialogContent>
    </Dialog>
  );
}
