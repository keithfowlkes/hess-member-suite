import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSignature, GraduationCap, Landmark, DollarSign } from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { ContractInformationTab } from '@/components/board/ContractInformationTab';
import { FeeStatsDrilldownContent } from '@/components/FeeStatsDrilldownModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { useBoardActivity } from '@/hooks/useBoardActivity';
import { useBoardMemberRevenue } from '@/hooks/useBoardMemberRevenue';
import { supabase } from '@/integrations/supabase/client';
import type { BoardTab } from '@/lib/boardActivity';
import { getBoardOfDirectorsAccess } from '@/lib/boardOfDirectors';
import CohortInformation from './CohortInformation';

function RevenueBreakdownTab() {
  const { summary: revenue, loading } = useBoardMemberRevenue();

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-3" aria-label="Loading total revenue breakdown">
        {[1, 2, 3].map((item) => <div key={item} className="h-28 animate-pulse rounded-md bg-muted" />)}
      </div>
    );
  }

  return (
    <FeeStatsDrilldownContent
      title="Total Revenue Breakdown"
      description="Base annual dues and payments collected, excluding Stripe card clearing fees."
      organizations={revenue.organizations}
      amountLabel="Annual Fee"
      showPaymentStatus
      summary={[
        {
          label: 'Annual Total Billed',
          value: `$${revenue.totalBilled.toLocaleString()}`,
        },
        {
          label: 'Current Paid Revenue',
          value: `$${revenue.paidRevenue.toLocaleString()}`,
          tone: 'success',
        },
        {
          label: 'Outstanding',
          value: `$${Math.max(revenue.totalBilled - revenue.paidRevenue, 0).toLocaleString()}`,
          tone: 'warning',
        },
      ]}
      getAmount={(organization) => organization.annual_fee_amount}
    />
  );
}

export default function BoardOfDirectors() {
  const { user, loading: authLoading } = useAuth();
  const [roles, setRoles] = useState<string[]>([]);
  const [rolesLoading, setRolesLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const loadRoles = async () => {
      if (!user) {
        setRoles([]);
        setRolesLoading(false);
        return;
      }

      setRolesLoading(true);
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);

      if (!active) return;
      if (error) {
        console.error('Unable to load Board of Directors access:', error);
        setRoles([]);
      } else {
        setRoles(data?.map((row) => row.role) || []);
      }
      setRolesLoading(false);
    };

    void loadRoles();
    return () => { active = false; };
  }, [user]);

  const access = getBoardOfDirectorsAccess(roles);
  const { activity, markTabViewed } = useBoardActivity(access.canViewPage);
  const defaultTab: BoardTab = access.canViewCohorts ? 'cohorts' : 'revenue';
  const requestedTab = searchParams.get('tab');
  const activeTab: BoardTab = requestedTab === 'cohorts' && access.canViewCohorts
    ? 'cohorts'
    : requestedTab === 'revenue' && access.canViewRevenue
      ? 'revenue'
      : requestedTab === 'contracts' && access.canViewContracts
        ? 'contracts'
        : defaultTab;
  const activeActivity = activity[activeTab];

  useEffect(() => {
    if (!access.canViewPage || !activeActivity.hasUpdates) return;
    markTabViewed({ tab: activeTab, latestActivityAt: activeActivity.latestActivityAt });
  }, [
    access.canViewPage,
    activeTab,
    activeActivity.hasUpdates,
    activeActivity.latestActivityAt,
    markTabViewed,
  ]);

  const selectTab = (tab: string) => {
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="sticky top-0 z-50 flex items-center gap-2 border-b bg-background p-4 lg:hidden">
            <SidebarTrigger className="h-10 w-10 rounded-md border-2 border-primary bg-primary/10 hover:bg-primary/20" />
            <span className="text-lg font-semibold">HESS Consortium</span>
          </div>

          <div className="p-4 md:p-8">
            <header className="mb-6">
              <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight">
                <Landmark className="h-8 w-8 text-primary" />
                Board of Directors Dashboard
              </h1>
              <p className="mt-2 text-muted-foreground">
                Cohort information, financial oversight and contract information for HESS leadership.
              </p>
            </header>

            {authLoading || rolesLoading ? (
              <div className="space-y-4" aria-label="Checking Board of Directors access">
                <div className="h-12 animate-pulse rounded-md bg-muted" />
                <div className="h-64 animate-pulse rounded-md bg-muted" />
              </div>
            ) : !access.canViewPage ? (
              <Card className="mx-auto max-w-md">
                <CardHeader>
                  <CardTitle>Access Denied</CardTitle>
                  <CardDescription>
                    This area is available only to users with the board member role.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button variant="outline" className="w-full" onClick={() => navigate('/')}>
                    Return to Dashboard
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Tabs value={activeTab} onValueChange={selectTab} className="w-full">
                <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
                  {access.canViewCohorts && (
                    <TabsTrigger value="cohorts" className="gap-2">
                      <GraduationCap className="h-4 w-4" />
                      Your Cohort Information
                      {activity.cohorts.hasUpdates && (
                        <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">New</Badge>
                      )}
                    </TabsTrigger>
                  )}
                  {access.canViewRevenue && (
                    <TabsTrigger value="revenue" className="gap-2">
                      <DollarSign className="h-4 w-4" />
                      Total Revenue Breakdown
                      {activity.revenue.hasUpdates && (
                        <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">New</Badge>
                      )}
                    </TabsTrigger>
                  )}
                  {access.canViewContracts && (
                    <TabsTrigger value="contracts" className="gap-2">
                      <FileSignature className="h-4 w-4" />
                      Contract Information
                      {activity.contracts.hasUpdates && (
                        <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">New</Badge>
                      )}
                    </TabsTrigger>
                  )}
                </TabsList>

                {access.canViewCohorts && (
                  <TabsContent value="cohorts" className="mt-6">
                    <CohortInformation embedded />
                  </TabsContent>
                )}
                {access.canViewRevenue && (
                  <TabsContent value="revenue" className="mt-6">
                    <RevenueBreakdownTab />
                  </TabsContent>
                )}
                {access.canViewContracts && (
                  <TabsContent value="contracts" className="mt-6">
                    <ContractInformationTab />
                  </TabsContent>
                )}
              </Tabs>
            )}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
