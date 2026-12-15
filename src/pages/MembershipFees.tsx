import { useState, useEffect } from 'react';
import * as React from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/AppSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMembers } from '@/hooks/useMembers';
import { useInvoices } from '@/hooks/useInvoices';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useResendInvoice } from '@/hooks/useResendInvoice';
import { useSystemSettings, useUpdateSystemSetting } from '@/hooks/useSystemSettings';
import { Switch } from '@/components/ui/switch';
import { renderInvoiceEmailHTML } from '@/utils/invoiceEmailRenderer';
import { isDuesPaidForCurrentPeriod } from '@/utils/membershipDuesStatus';
import { setupDefaultInvoiceTemplate } from '@/utils/setupDefaultInvoiceTemplate';
import { ProfessionalInvoice } from '@/components/ProfessionalInvoice';
import { InvoiceDialog } from '@/components/InvoiceDialog';
import { InvoiceTemplateEditor } from '@/components/InvoiceTemplateEditor';
import { PendingOrganizationsModal } from '@/components/PendingOrganizationsModal';
import { FeeStatsDrilldownModal } from '@/components/FeeStatsDrilldownModal';
import { supabase } from '@/integrations/supabase/client';
import { 
  DollarSign, 
  Calendar as CalendarIcon, 
  Users, 
  TrendingUp, 
  FileText,
  Settings,
  Download,
  Send,
  CheckSquare,
  Eye,
  Plus,
  Search,
  Building2,
  ChevronDown,
  CheckCircle,
  Mail,
  Printer,
  X,
  Trash2,
  Clock,
  CreditCard,
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { ScheduledEmailBatches } from '@/components/membership-fees/ScheduledEmailBatches';
import { getCurrentInvoicePeriod, parseInvoiceDate, toInvoiceDateString } from '@/utils/invoicePeriod';
import { getInvoiceRevenueWithoutCardFee, getMembershipFeeWithoutCardFee } from '@/lib/membershipFees';

interface FeesStats {
  totalOrganizations: number;
  totalRevenue: number;
  paidFees: number;
  pendingFees: number;
  overdueRenewals: number;
  averageFeeAmount: number;
}

export default function MembershipFees() {
  const { organizations, loading, updateOrganization, markAllOrganizationsActive } = useMembers();
  const { invoices, createInvoice, markAsPaid, markAsUnpaid, sendInvoice, markAllInvoicesAsPaid, deleteInvoice, fetchInvoices } = useInvoices();
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const resendInvoice = useResendInvoice();
  const { data: systemSettings } = useSystemSettings();
  const updateSystemSetting = useUpdateSystemSetting();
  
  // Fee management states
  const [bulkFeeAmount, setBulkFeeAmount] = useState<string>('');
  const [bulkRenewalDate, setBulkRenewalDate] = useState<Date>();
  const [isUpdating, setIsUpdating] = useState(false);
  const [selectedOrganizations, setSelectedOrganizations] = useState<Set<string>>(new Set());
  const [isSendingInvoices, setIsSendingInvoices] = useState(false);
  const [isUpdatingFeeTiers, setIsUpdatingFeeTiers] = useState(false);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [feeTierUpdateProgress, setFeeTierUpdateProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const [feeTierUpdateResults, setFeeTierUpdateResults] = useState<{ successCount: number; failures: string[] } | null>(null);
  
  // Invoice management states
  const [searchTerm, setSearchTerm] = useState('');
  const [dateSearch, setDateSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [templateEditorOpen, setTemplateEditorOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [previewOrganization, setPreviewOrganization] = useState(null);
  
  const [activeTab, setActiveTab] = useState("overview");

  // Refresh when the invoice tab is opened so records restored or changed
  // outside this browser session appear without requiring a full page reload.
  useEffect(() => {
    if (activeTab === 'invoices') {
      void fetchInvoices();
    }
  }, [activeTab]);

  // Test email states
  const [testEmailData, setTestEmailData] = useState({
    to: '',
    subject: 'HESS Consortium - Test Invoice',
    message: 'Please find attached your test membership invoice from the HESS Consortium.'
  });
  const [isTestEmailLoading, setIsTestEmailLoading] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{
    success: boolean;
    message: string;
    timestamp?: string;
    emailId?: string;
  } | null>(null);

  // Overdue modal states
  const [overdueModalOpen, setOverdueModalOpen] = useState(false);
  const [sendingReminders, setSendingReminders] = useState<Set<string>>(new Set());

  // Pending modal states
  const [pendingModalOpen, setPendingModalOpen] = useState(false);

  // Drill-down modals for stat cards
  const [drilldownType, setDrilldownType] = useState<null | 'organizations' | 'revenue' | 'active' | 'average'>(null);

  // Prorated fee states
  const initialInvoicePeriod = getCurrentInvoicePeriod();
  const [defaultTermEndDate, setDefaultTermEndDate] = useState<Date>(initialInvoicePeriod.startDate);
  const [standardRenewalDate, setStandardRenewalDate] = useState<Date>(initialInvoicePeriod.startDate);
  const [proratedOrganizations, setProratedOrganizations] = useState<any[]>([]);
  const [updatingProrated, setUpdatingProrated] = useState<Set<string>>(new Set());
  const [prorationEnabled, setProrationEnabled] = useState(true);

  // Fee tier states
  const [fullMemberFee, setFullMemberFee] = useState<string>('1000');
  const [affiliateMemberFee, setAffiliateMemberFee] = useState<string>('500');
  const [stripeProcessingFee, setStripeProcessingFee] = useState<string>('9.27');
  const [organizationFeeTiers, setOrganizationFeeTiers] = useState<Record<string, string>>({});
  const [additionalFeeTiers, setAdditionalFeeTiers] = useState<Array<{id: string, name: string, amount: string}>>([]);

  const [addTierModalOpen, setAddTierModalOpen] = useState(false);
  const [newTierName, setNewTierName] = useState('');
  const [newTierAmount, setNewTierAmount] = useState('');
  const [deleteTierConfirmOpen, setDeleteTierConfirmOpen] = useState(false);
  const [tierToDelete, setTierToDelete] = useState<string | null>(null);
  const [organizationSearchTerm, setOrganizationSearchTerm] = useState('');
  
  // Member view dashboard toggle
  const [showMemberViewItems, setShowMemberViewItems] = useState(false);

  // Spreadsheet view states
  const [spreadsheetStartDate, setSpreadsheetStartDate] = useState<Date>();
  const [spreadsheetEndDate, setSpreadsheetEndDate] = useState<Date>();
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | 'paid' | 'unpaid'>('all');

  // Load member view toggle settings
  React.useEffect(() => {
    if (systemSettings) {
      const memberViewSetting = systemSettings.find(s => s.setting_key === 'show_member_view_items')?.setting_value;
      if (memberViewSetting) {
        setShowMemberViewItems(memberViewSetting === 'true');
      }
    }
  }, [systemSettings]);

  // Save member view toggle setting
  const handleToggleMemberViewItems = async (checked: boolean) => {
    setShowMemberViewItems(checked);
    try {
      await updateSystemSetting.mutateAsync({
        settingKey: 'show_member_view_items',
        settingValue: checked.toString(),
        description: 'Controls visibility of member dashboard fee information blocks'
      });
      
      toast({
        title: "Setting Updated",
        description: `Member fee information blocks are now ${checked ? 'visible' : 'hidden'} on member dashboards.`
      });
    } catch (error) {
      console.error('Error saving member view setting:', error);
      toast({
        title: "Error",
        description: "Failed to save setting.",
        variant: "destructive"
      });
      // Revert on error
      setShowMemberViewItems(!checked);
    }
  };

  // Setup default invoice template with HESS logo on component mount
  React.useEffect(() => {
    setupDefaultInvoiceTemplate();
  }, []);

  // Load fee tier settings and default term end date on mount
  React.useEffect(() => {
    if (systemSettings) {
      const fullFee = systemSettings.find(s => s.setting_key === 'full_member_fee')?.setting_value;
      const affiliateFee = systemSettings.find(s => s.setting_key === 'affiliate_member_fee')?.setting_value;
      const additionalTiers = systemSettings.find(s => s.setting_key === 'additional_fee_tiers')?.setting_value;
      const defaultTermEnd = systemSettings.find(s => s.setting_key === 'default_term_end_date')?.setting_value;
      const stripeFee = systemSettings.find(s => s.setting_key === 'stripe_processing_fee')?.setting_value;

      if (fullFee) setFullMemberFee(fullFee);
      if (affiliateFee) setAffiliateMemberFee(affiliateFee);
      if (stripeFee) setStripeProcessingFee(stripeFee);
      if (additionalTiers) {

        try {
          setAdditionalFeeTiers(JSON.parse(additionalTiers));
        } catch (error) {
          console.error('Error parsing additional fee tiers:', error);
        }
      }
      if (defaultTermEnd) {
        const termEndDate = parseInvoiceDate(defaultTermEnd) || new Date(defaultTermEnd);
        setDefaultTermEndDate(termEndDate);
        setStandardRenewalDate(termEndDate);
      }
    }
  }, [systemSettings]);

  // Create sample invoice data for preview
  const createSampleInvoice = (organization: any) => {
    const today = new Date();
    const dueDate = new Date();
    dueDate.setDate(today.getDate() + 30);
    
    const invoicePeriod = getCurrentInvoicePeriod(defaultTermEndDate);

    // Get prorated amount for this organization from the interface
    const proratedAmount = getProratedAmount(organization.id);
    // Check if organization has a specific fee tier set
    const feeTier = organizationFeeTiers[organization.id];
    const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
    const invoiceAmount = proratedAmount || tierAmount || organization.annual_fee_amount || 1000;

    return {
      id: `preview-${organization.id}`,
      organization_id: organization.id,
      invoice_number: `INV-PREVIEW-${Date.now()}`,
      amount: invoiceAmount,
      prorated_amount: proratedAmount, // Include prorated amount for preview
      invoice_date: format(today, 'yyyy-MM-dd'),
      due_date: format(dueDate, 'yyyy-MM-dd'),
      period_start_date: invoicePeriod.start,
      period_end_date: invoicePeriod.end,
      status: 'draft' as const,
      notes: proratedAmount 
        ? `Prorated membership fee for ${organization.name} (${Math.round((proratedAmount / (tierAmount || organization.annual_fee_amount || 1000)) * 100)}% of annual fee)`
        : `Annual membership fee for ${organization.name}`,
      created_at: today.toISOString(),
      updated_at: today.toISOString(),
      organizations: {
        id: organization.id,
        name: organization.name,
        email: organization.email,
        membership_status: organization.membership_status
      }
    };
  };

  // Calculate prorated fee based on membership start date to default term end date.
  // The billing period runs from (termEndDate - 1 year) → termEndDate (365 days).
  const calculateProratedFee = (membershipStartDate: string, annualFee: number, termEndDate: Date = defaultTermEndDate): number => {
    const startDate = new Date(membershipStartDate);
    let endDate = new Date(termEndDate);

    // If start date is after this term's end date, bump to the next term
    if (startDate > endDate) {
      endDate = new Date(endDate);
      endDate.setFullYear(endDate.getFullYear() + 1);
    }

    // The period runs from one year before the term end to the term end
    const periodStart = new Date(endDate);
    periodStart.setFullYear(periodStart.getFullYear() - 1);

    // Days from the registration date to the term end date
    const remainingDays = Math.max(
      Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)),
      0
    );

    // Total days in the billing period (should be 365)
    const totalDaysInPeriod = Math.ceil((endDate.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24));

    // If they registered before the period started, they owe the full annual fee
    if (startDate <= periodStart) return Math.round(annualFee);

    // Prorated amount (minimum 25% of the annual fee)
    const proratedAmount = Math.max((remainingDays / totalDaysInPeriod) * annualFee, annualFee * 0.25);

    return Math.round(proratedAmount);
  };

  // Get organizations that need prorated calculation
  const getOrganizationsNeedingProration = () => {
    // The period runs from (termEnd - 1 year) → termEnd
    const periodStart = new Date(defaultTermEndDate);
    periodStart.setFullYear(periodStart.getFullYear() - 1);

    return organizations.filter(org => {
      if (!org.membership_start_date || !org.annual_fee_amount) return false;

      const startDate = new Date(org.membership_start_date);

      // Only include members who joined after the current billing period started
      // and before the term end date.
      return startDate > periodStart && startDate < defaultTermEndDate;
    }).map(org => {
      const calculatedProrated = calculateProratedFee(
        org.membership_start_date!,
        org.annual_fee_amount!,
        defaultTermEndDate
      );

      return {
        ...org,
        calculatedProratedFee: calculatedProrated,
        remainingDays: Math.ceil((defaultTermEndDate.getTime() - new Date(org.membership_start_date!).getTime()) / (1000 * 60 * 60 * 24))
      };
    });
  };

  // Update prorated fee for an organization
  const updateProratedFee = async (organizationId: string, proratedAmount: number) => {
    setUpdatingProrated(prev => new Set([...prev, organizationId]));
    
    try {
      // Store prorated amount in state for now (could be saved to a separate table later)
      setProratedOrganizations(prev => {
        const existing = prev.find(p => p.id === organizationId);
        if (existing) {
          return prev.map(p => p.id === organizationId ? { ...p, proratedAmount } : p);
        } else {
          return [...prev, { id: organizationId, proratedAmount }];
        }
      });
      
      toast({
        title: "Success",
        description: "Prorated fee updated successfully."
      });
    } catch (error) {
      console.error('Error updating prorated fee:', error);
      toast({
        title: "Error",
        description: "Failed to update prorated fee.",
        variant: "destructive"
      });
    } finally {
      setUpdatingProrated(prev => {
        const newSet = new Set(prev);
        newSet.delete(organizationId);
        return newSet;
      });
    }
  };

  // Bulk apply calculated prorated fees
  const applyBulkProratedFees = async () => {
    const orgsNeedingProration = getOrganizationsNeedingProration();
    if (orgsNeedingProration.length === 0) return;
    
    setIsUpdating(true);
    try {
      // Store all prorated amounts in state
      const proratedData = orgsNeedingProration.map(org => ({
        id: org.id,
        proratedAmount: org.calculatedProratedFee
      }));
      
      setProratedOrganizations(proratedData);
      
      toast({
        title: "Success",
        description: `Applied prorated fees to ${orgsNeedingProration.length} organizations.`
      });
    } catch (error) {
      console.error('Error applying bulk prorated fees:', error);
      toast({
        title: "Error", 
        description: "Failed to apply prorated fees.",
        variant: "destructive"
      });
    } finally {
      setIsUpdating(false);
    }
  };

  // Get prorated amount for an organization
  const getProratedAmount = (organizationId: string): number | null => {
    if (!prorationEnabled) return null;
    const proratedOrg = proratedOrganizations.find(p => p.id === organizationId);
    return proratedOrg?.proratedAmount || null;
  };

  // Save fee tier settings
  const handleSaveFeeTiers = async () => {
    try {
      await updateSystemSetting.mutateAsync({
        settingKey: 'full_member_fee',
        settingValue: fullMemberFee,
        description: 'Annual fee amount for full members'
      });
      
      await updateSystemSetting.mutateAsync({
        settingKey: 'affiliate_member_fee', 
        settingValue: affiliateMemberFee,
        description: 'Annual fee amount for affiliate members'
      });

      await updateSystemSetting.mutateAsync({
        settingKey: 'stripe_processing_fee',
        settingValue: stripeProcessingFee,
        description: 'Amount subtracted from invoice total for the ACH/Check version of an invoice'
      });

      // Always save additional fee tiers to persist deletions
      await updateSystemSetting.mutateAsync({
        settingKey: 'additional_fee_tiers',
        settingValue: JSON.stringify(additionalFeeTiers),
        description: 'Additional custom fee tiers'
      });


      toast({
        title: "Success",
        description: "Fee tier pricing updated successfully."
      });
    } catch (error) {
      console.error('Error saving fee tiers:', error);
      toast({
        title: "Error",
        description: "Failed to save fee tier pricing.",
        variant: "destructive"
      });
    }
  };

  // Set organization fee tier
  const setOrganizationFeeTier = (organizationId: string, tier: string) => {
    setOrganizationFeeTiers(prev => ({
      ...prev,
      [organizationId]: tier
    }));
  };

  // Get fee amount for tier
  const getFeeAmountForTier = (tier: string): number => {
    if (tier === 'full') return parseFloat(fullMemberFee);
    if (tier === 'affiliate') return parseFloat(affiliateMemberFee);
    
    const additionalTier = additionalFeeTiers.find(t => t.id === tier);
    return additionalTier ? parseFloat(additionalTier.amount) : 0;
  };

  // Persist additional fee tiers to system_settings immediately
  const persistAdditionalFeeTiers = async (
    tiers: Array<{ id: string; name: string; amount: string }>
  ) => {
    await updateSystemSetting.mutateAsync({
      settingKey: 'additional_fee_tiers',
      settingValue: JSON.stringify(tiers),
      description: 'Additional custom fee tiers'
    });
  };

  // Add new fee tier
  const handleAddFeeTier = async () => {
    if (!newTierName || !newTierAmount) {
      toast({
        title: "Invalid Input",
        description: "Please provide both tier name and amount.",
        variant: "destructive"
      });
      return;
    }

    const newTier = {
      id: `custom_${Date.now()}`,
      name: newTierName,
      amount: newTierAmount
    };

    const previous = additionalFeeTiers;
    const updated = [...previous, newTier];
    setAdditionalFeeTiers(updated);
    setNewTierName('');
    setNewTierAmount('');
    setAddTierModalOpen(false);

    try {
      await persistAdditionalFeeTiers(updated);
      toast({
        title: "Success",
        description: `Fee tier "${newTier.name}" added and saved.`
      });
    } catch (error) {
      console.error('Error saving new fee tier:', error);
      setAdditionalFeeTiers(previous);
      toast({
        title: "Error",
        description: "Failed to save the new fee tier.",
        variant: "destructive"
      });
    }
  };

  // Remove fee tier
  const handleRemoveFeeTier = async (tierId: string) => {
    const previous = additionalFeeTiers;
    const updated = previous.filter(tier => tier.id !== tierId);
    setAdditionalFeeTiers(updated);
    // Remove tier assignments for this tier
    setOrganizationFeeTiers(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(orgId => {
        if (next[orgId] === tierId) {
          delete next[orgId];
        }
      });
      return next;
    });

    try {
      await persistAdditionalFeeTiers(updated);
      toast({
        title: "Success",
        description: "Fee tier deleted and saved."
      });
    } catch (error) {
      console.error('Error removing fee tier:', error);
      setAdditionalFeeTiers(previous);
      toast({
        title: "Error",
        description: "Failed to delete the fee tier.",
        variant: "destructive"
      });
    }
  };

  // Confirm delete fee tier
  const confirmDeleteFeeTier = (tierId: string) => {
    setTierToDelete(tierId);
    setDeleteTierConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (tierToDelete) {
      const id = tierToDelete;
      setTierToDelete(null);
      setDeleteTierConfirmOpen(false);
      await handleRemoveFeeTier(id);
    }
  };

  // Get tier display name
  const getTierDisplayName = (tier: string): string => {
    if (tier === 'full') return 'Full Member';
    if (tier === 'affiliate') return 'Affiliate';
    
    const additionalTier = additionalFeeTiers.find(t => t.id === tier);
    return additionalTier ? additionalTier.name : 'Unknown Tier';
  };

  // Save default term end date
  const handleSaveDefaultTermEnd = async () => {
    try {
      await updateSystemSetting.mutateAsync({
        settingKey: 'default_term_end_date',
        settingValue: toInvoiceDateString(defaultTermEndDate),
        description: 'Default membership term end date for billing calculations'
      });
      
      setStandardRenewalDate(defaultTermEndDate);
      
      toast({
        title: "Success",
        description: "Default membership term end date updated successfully."
      });
    } catch (error: any) {
      console.error('Error saving default term end date:', error);
      toast({
        title: "Error",
        description: error?.message || error?.error_description || "Failed to save default term end date.",
        variant: "destructive"
      });
    }
  };

  // Filter organizations based on search term
  const filteredOrganizations = organizations.filter(org =>
    org.name.toLowerCase().includes(organizationSearchTerm.toLowerCase()) ||
    org.email?.toLowerCase().includes(organizationSearchTerm.toLowerCase()) ||
    org.membership_status.toLowerCase().includes(organizationSearchTerm.toLowerCase())
  );

  // Calculate fee statistics
  const calculateStats = (): FeesStats => {
    const total = organizations.length;
    const totalRevenue = organizations.reduce((sum, org) => sum + (parseFloat(org.annual_fee_amount?.toString() || '0')), 0);
    const paid = organizations.filter(org => org.membership_status === 'active').length;
    const pending = organizations.filter(org => org.membership_status === 'pending').length;
    const overdue = organizations.filter(org => {
      if (!org.membership_end_date) return false;
      return new Date(org.membership_end_date) < new Date() && org.membership_status !== 'active';
    }).length;
    
    // Calculate average fee only for organizations with fee amounts set
    const orgsWithFees = organizations.filter(org => org.annual_fee_amount && org.annual_fee_amount > 0);
    const averageFee = orgsWithFees.length > 0 ? totalRevenue / orgsWithFees.length : 0;

    return {
      totalOrganizations: total,
      totalRevenue,
      paidFees: paid,
      pendingFees: pending,
      overdueRenewals: overdue,
      averageFeeAmount: averageFee
    };
  };

  const stats = calculateStats();

  // Get overdue organizations
  const overdueOrganizations = organizations.filter(org => {
    if (!org.membership_end_date) return false;
    return new Date(org.membership_end_date) < new Date() && org.membership_status !== 'active';
  });

  // Get organization's payment status. Uses the same "current membership period"
  // logic as the Admin -> Member Organizations listing so the two views stay in
  // sync: an org is 'paid' when it has ANY paid invoice covering today's date
  // (or, as a fallback, any paid invoice in the current calendar year).
  const getPaymentStatus = (organizationId: string) => {
    const orgInvoices = invoices.filter(inv => inv.organization_id === organizationId);
    return isDuesPaidForCurrentPeriod(orgInvoices) ? 'paid' : 'pending';
  };


  // Filter invoices for search
  const filteredInvoices = invoices.filter(invoice => {
    const matchesSearch = invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.organizations?.name.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesDate = !dateSearch || 
      format(new Date(invoice.invoice_date), 'yyyy-MM-dd') === dateSearch ||
      format(new Date(invoice.due_date), 'yyyy-MM-dd') === dateSearch;
    
    return matchesSearch && matchesDate;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-green-500/10 text-green-700 border-green-200';
      case 'active': return 'bg-green-500/10 text-green-700 border-green-200';
      case 'sent': return 'bg-blue-500/10 text-blue-700 border-blue-200';
      case 'overdue': return 'bg-red-500/10 text-red-700 border-red-200';
      case 'cancelled': return 'bg-gray-500/10 text-gray-700 border-gray-200';
      case 'draft': return 'bg-yellow-500/10 text-yellow-700 border-yellow-200';
      case 'pending': return 'bg-yellow-500/10 text-yellow-700 border-yellow-200';
      case 'expired': return 'bg-red-500/10 text-red-700 border-red-200';
      default: return 'bg-gray-500/10 text-gray-700 border-gray-200';
    }
  };

  const handleBulkUpdate = async () => {
    if (!bulkFeeAmount && !bulkRenewalDate) {
      toast({
        title: "Invalid Input",
        description: "Please provide either a fee amount or renewal date.",
        variant: "destructive"
      });
      return;
    }

    setIsUpdating(true);
    
    // Show working toast
    const { dismiss } = toast({
      title: "Updating Organizations",
      description: `Processing ${organizations.length} organization${organizations.length !== 1 ? 's' : ''}...`,
    });
    
    try {
      const updates = [];
      
      for (const org of organizations) {
        const updateData: any = {};
        
        if (bulkFeeAmount) {
          updateData.annual_fee_amount = parseFloat(bulkFeeAmount);
        }
        
        if (bulkRenewalDate) {
          updateData.membership_end_date = format(bulkRenewalDate, 'yyyy-MM-dd');
          // Also set start date to one year before if not set
          if (!org.membership_start_date) {
            const startDate = new Date(bulkRenewalDate);
            startDate.setFullYear(startDate.getFullYear() - 1);
            updateData.membership_start_date = format(startDate, 'yyyy-MM-dd');
          }
        }
        
        // Use silent mode to prevent individual toasts
        updates.push(updateOrganization(org.id, updateData, true));
      }
      
      await Promise.all(updates);
      
      // Dismiss working toast and show success
      dismiss();
      toast({
        title: "Success",
        description: `Updated ${organizations.length} organization${organizations.length !== 1 ? 's' : ''}.`
      });
      
      setBulkFeeAmount('');
      setBulkRenewalDate(undefined);
    } catch (error) {
      console.error('Error updating organizations:', error);
      dismiss();
      toast({
        title: "Error",
        description: "Failed to update organizations. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedOrganizations(new Set(organizations.map(org => org.id)));
    } else {
      setSelectedOrganizations(new Set());
    }
  };

  const handleSelectOrganization = (organizationId: string, checked: boolean) => {
    const newSelected = new Set(selectedOrganizations);
    if (checked) {
      newSelected.add(organizationId);
    } else {
      newSelected.delete(organizationId);
    }
    setSelectedOrganizations(newSelected);
  };

  const handleSendSelectedInvoices = async (resendOnly = false) => {
      if (selectedOrganizations.size === 0) {
        toast({
          title: "No organizations selected",
          description: "Please select organizations to send invoices to.",
          variant: "destructive"
        });
        return;
      }

      setIsSendingInvoices(true);
      try {
        const today = new Date();
        const dueDate = new Date();
        dueDate.setDate(today.getDate() + 30); // 30 days from now

        const invoicePeriod = getCurrentInvoicePeriod(defaultTermEndDate);

        // Look up existing invoices for this period so we never create duplicates
        const { data: existingRows } = await supabase
          .from('invoices')
          .select('id, organization_id, invoice_number, amount, prorated_amount, due_date, notes, status')
          .in('organization_id', Array.from(selectedOrganizations))
          .eq('period_start_date', invoicePeriod.start);
        const existingByOrg = new Map((existingRows || []).map((r: any) => [r.organization_id, r]));

        let successCount = 0;
        let reusedCount = 0;
        let skippedCount = 0;
        let errorCount = 0;
        const emailsToSend = [];

        for (const organizationId of selectedOrganizations) {
          try {
            const organization = organizations.find(org => org.id === organizationId);
            if (!organization) continue;

            const existing: any = existingByOrg.get(organizationId);
            if (existing?.status === 'paid') { skippedCount++; continue; }
            if (!existing && resendOnly) { skippedCount++; continue; }

            // Check if there's a prorated amount set for this organization
            const proratedAmount = existing ? (existing.prorated_amount ?? undefined) : getProratedAmount(organizationId);
            // Check if organization has a specific fee tier set
            const feeTier = organizationFeeTiers[organizationId];
            const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
            const invoiceAmount = existing ? Number(existing.amount) : (proratedAmount || tierAmount || organization.annual_fee_amount || 1000);

            // Reuse the existing invoice for this period, otherwise create one
            const newInvoice = existing || await createInvoice({
              organization_id: organizationId,
              amount: invoiceAmount,
              prorated_amount: proratedAmount,
              due_date: format(dueDate, 'yyyy-MM-dd'),
              period_start_date: invoicePeriod.start,
              period_end_date: invoicePeriod.end,
              notes: proratedAmount 
                ? `Prorated membership fee for ${organization.name} (${Math.round((proratedAmount / (organization.annual_fee_amount || 1000)) * 100)}% of annual fee)`
                : `Annual membership fee for ${organization.name}`
            });

            if (existing) {
              reusedCount++;
              await supabase.from('invoices').update({ sent_date: new Date().toISOString(), status: existing.status === 'draft' ? 'sent' : existing.status }).eq('id', existing.id);
            } else {
              successCount++;
            }

            // Prepare email for bulk sending if organization has email
            if (organization.email) {
              // Get the invoice number - use a generated one if newInvoice doesn't have it
              const invoiceNumber = newInvoice?.invoice_number || `INV-${Date.now()}`;
              const subject = `HESS Consortium - Invoice ${invoiceNumber}`;

              // Retain the original invoice's due date and period when resending;
              // only brand-new invoices use the freshly computed values.
              const invoiceEmailData = {
                organization_name: organization.name || '',
                invoice_number: invoiceNumber,
                amount: `$${(invoiceAmount || 0).toLocaleString()}`,
                prorated_amount: proratedAmount ? `$${proratedAmount.toLocaleString()}` : undefined,
                due_date: existing?.due_date || format(dueDate, 'yyyy-MM-dd'),
                period_start_date: existing?.period_start_date || invoicePeriod.start,
                period_end_date: existing?.period_end_date || invoicePeriod.end,
                notes: newInvoice?.notes || ''
              };

              const invoiceHTML = renderInvoiceEmailHTML(invoiceEmailData);

              emailsToSend.push({
                to: organization.email,
                subject,
                template: invoiceHTML,
                invoiceId: newInvoice?.id,
                organizationName: organization.name
              });
            }
          } catch (error) {
            console.error(`Failed to create invoice for organization ${organizationId}:`, error);
            errorCount++;
          }
        }

        // Send all emails using the bulk email delivery system
        if (emailsToSend.length > 0) {
          try {
            const { data, error } = await supabase.functions.invoke('bulk-email-delivery', {
              body: {
                emails: emailsToSend,
                type: 'invoice_bulk',
                scheduleWindowHours: 12,
              }
            });

            if (error) {
              console.error('Bulk email delivery failed:', error);
              toast({
                title: "Invoices created with email issues",
                description: `${successCount} invoice${successCount !== 1 ? 's' : ''} created, but there were issues sending emails. Check the logs for details.`,
                variant: "destructive"
              });
            } else {
              const count = (data as any)?.count ?? emailsToSend.length;
              const windowHours = (data as any)?.windowHours ?? 12;
              toast({
                title: resendOnly ? "Invoice emails scheduled" : "Invoices sent — emails scheduled",
                description: `${successCount} new invoice${successCount !== 1 ? 's' : ''} created, ${reusedCount} existing invoice${reusedCount !== 1 ? 's' : ''} re-sent${skippedCount ? `, ${skippedCount} skipped (already paid or no invoice)` : ''}. ${count} email${count !== 1 ? 's' : ''} will be sent evenly over the next ${windowHours} hours to protect deliverability.`
              });
            }
          } catch (emailError) {
            console.error('Failed to invoke bulk email delivery:', emailError);
            toast({
              title: "Invoices created but emails failed",
              description: `${successCount} invoice${successCount !== 1 ? 's' : ''} created successfully, but email delivery failed.`,
              variant: "destructive"
            });
          }
        } else {
          toast({
            title: "Invoices created",
            description: `${successCount} invoice${successCount !== 1 ? 's' : ''} created successfully. No emails sent (organizations missing email addresses).`
          });
        }

        if (errorCount > 0 && successCount === 0) {
          toast({
            title: "Failed to create invoices",
            description: "All invoice creation attempts failed. Please try again.",
            variant: "destructive"
          });
        }

        // Clear selection after processing
        setSelectedOrganizations(new Set());
      } catch (error) {
        console.error('Error creating/sending invoices:', error);
        toast({
          title: "Error",
          description: "Failed to create and send invoices. Please try again.",
          variant: "destructive"
        });
      } finally {
        setIsSendingInvoices(false);
      }
    };

  const handleMarkAsPaid = async (invoiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await markAsPaid(invoiceId);
  };

  const handleMarkAsUnpaid = async (invoiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await markAsUnpaid(invoiceId);
  };

  const handleSendInvoice = async (invoiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      console.log('Attempting to send invoice:', invoiceId);
      const invoice = invoices.find(inv => inv.id === invoiceId);
      if (!invoice) throw new Error('Invoice not found');
      console.log('Found invoice:', invoice);
      
      const toEmail = invoice.organizations?.email;
      if (!toEmail) throw new Error('Organization has no email');
      console.log('Sending to email:', toEmail);
      
      const subject = `HESS Consortium - Invoice ${invoice.invoice_number}`;

      const invoiceEmailData = {
        organization_name: invoice.organizations?.name || '',
        invoice_number: invoice.invoice_number,
        amount: `$${(invoice.prorated_amount || invoice.amount || 0).toLocaleString()}`,
        prorated_amount: invoice.prorated_amount ? `$${invoice.prorated_amount.toLocaleString()}` : undefined,
        due_date: invoice.due_date,
        period_start_date: invoice.period_start_date,
        period_end_date: invoice.period_end_date,
        notes: invoice.notes || ''
      };

      console.log('Invoice email data:', invoiceEmailData);
      const invoiceHTML = renderInvoiceEmailHTML(invoiceEmailData);
      console.log('Generated HTML length:', invoiceHTML.length);

      const { data, error } = await supabase.functions.invoke('centralized-email-delivery-public', {
        body: {
          type: 'custom',
          to: toEmail,
          subject,
          template: invoiceHTML
        }
      });
      console.log('Email function response:', { data, error });
      
      if (error) throw error;

      await sendInvoice(invoiceId);
      toast({ title: 'Invoice email sent', description: `Invoice ${invoice.invoice_number} sent to ${toEmail}` });
    } catch (err: any) {
      console.error('Failed to send invoice email:', err);
      toast({ title: 'Error', description: err.message || 'Failed to send invoice email', variant: 'destructive' });
    }
  };

  const handleResendInvoice = async (invoiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    resendInvoice.mutate({ invoiceId });
  };

  // Send invoice to an alternate email address (does not change the invoice recipient on file)
  const [altEmailInvoice, setAltEmailInvoice] = useState<{ id: string; organizationName?: string; defaultEmail?: string } | null>(null);
  const [altEmail, setAltEmail] = useState('');
  const openSendToDialog = (invoice: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setAltEmailInvoice({
      id: invoice.id,
      organizationName: invoice.organizations?.name,
      defaultEmail: invoice.organizations?.email,
    });
    setAltEmail('');
  };
  const submitSendToAltEmail = async () => {
    const email = altEmail.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({
        title: 'Invalid email',
        description: 'Please enter a valid email address.',
        variant: 'destructive',
      });
      return;
    }
    if (!altEmailInvoice) return;
    try {
      await resendInvoice.mutateAsync({ invoiceId: altEmailInvoice.id, overrideEmail: email });
      setAltEmailInvoice(null);
      setAltEmail('');
    } catch {
      // toast handled inside the hook
    }
  };

  const handleDeleteInvoice = async (invoiceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this invoice? This action cannot be undone.')) {
      await deleteInvoice(invoiceId);
    }
  };

  // Test email function
  const handleSendTestInvoice = async () => {
    if (!testEmailData.to.trim()) {
      toast({
        title: 'Email Required',
        description: 'Please enter an email address to send the test invoice to.',
        variant: 'destructive',
      });
      return;
    }

    setIsTestEmailLoading(true);
    setTestEmailResult(null);

    try {
      // Create dummy organization and invoice data
      const dummyOrg = {
        id: 'test-org-123',
        name: 'Test University',
        email: testEmailData.to.trim(),
        annual_fee_amount: 1000,
        membership_status: 'active' as const,
        membership_start_date: format(new Date(), 'yyyy-MM-dd'),
        membership_end_date: format(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd')
      };

      const dummyInvoice = createSampleInvoice(dummyOrg);

      // Generate HTML content for the invoice
      const invoiceHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px; border-bottom: 3px solid #6b7280; padding-bottom: 20px;">
            <h1 style="color: #6b7280; margin: 0; font-size: 2.5rem;">INVOICE</h1>
            <p style="color: #666; margin: 10px 0;">#${dummyInvoice.invoice_number}</p>
          </div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 30px;">
            <div>
              <h3 style="color: #6b7280; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px;">Bill To:</h3>
              <p><strong>${dummyOrg.name}</strong></p>
              <p>Organization Address</p>
              <p>${dummyOrg.email}</p>
            </div>
            <div>
              <h3 style="color: #6b7280; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px;">Invoice Details:</h3>
              <p><strong>Invoice Date:</strong> ${format(new Date(dummyInvoice.invoice_date), 'MMM dd, yyyy')}</p>
              <p><strong>Due Date:</strong> ${format(new Date(dummyInvoice.due_date), 'MMM dd, yyyy')}</p>
              <p><strong>Period:</strong> ${format(new Date(dummyInvoice.period_start_date), 'MMM dd, yyyy')} - ${format(new Date(dummyInvoice.period_end_date), 'MMM dd, yyyy')}</p>
            </div>
          </div>

          <table style="width: 100%; border-collapse: collapse; margin: 30px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
            <thead>
              <tr style="background: linear-gradient(135deg, #6b7280, #4b5563);">
                <th style="color: white; padding: 15px; text-align: left; font-weight: 600;">Description</th>
                <th style="color: white; padding: 15px; text-align: left; font-weight: 600;">Period</th>
                <th style="color: white; padding: 15px; text-align: right; font-weight: 600;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb;">
                  <strong>Annual Membership Fee</strong>
                  ${dummyInvoice.prorated_amount ? '<div style="font-size: 0.8rem; color: #666; margin-top: 0.25rem;">Prorated from membership start date</div>' : ''}
                </td>
                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb;">
                  ${format(new Date(dummyInvoice.period_start_date), 'MMM dd, yyyy')} - ${format(new Date(dummyInvoice.period_end_date), 'MMM dd, yyyy')}
                </td>
                <td style="padding: 15px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 600;">
                  $${(dummyInvoice.prorated_amount || dummyInvoice.amount).toLocaleString()}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr style="background: #f8fafc; font-weight: bold; font-size: 1.1rem;">
                <td colspan="2" style="padding: 15px;"><strong>Total Due:</strong></td>
                <td style="padding: 15px; text-align: right;">
                  <strong>${(dummyInvoice.prorated_amount || dummyInvoice.amount).toLocaleString()}</strong>
                </td>
              </tr>
            </tfoot>
          </table>

          <div style="background: #f9fafb; padding: 20px; border-left: 4px solid #6b7280; margin: 30px 0;">
            <h3 style="color: #6b7280; margin-bottom: 10px;">Payment Information</h3>
            <p>Please remit payment within 30 days of the invoice date.</p>
            <p><strong>Contact:</strong> billing@hessconsortium.org</p>
          </div>

          <div style="text-align: center; padding: 15px; background: #f8fafc; border-radius: 8px; margin-top: 30px;">
            <p style="color: #666; margin: 0;">Thank you for your membership in the HESS Consortium!</p>
          </div>
        </div>
      `;

      const emailContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">Test Invoice from HESS Consortium</h2>
          <p>${testEmailData.message}</p>
          <div style="margin: 20px 0; padding: 15px; background-color: #f9f9f9; border-radius: 8px;">
            <p><strong>This is a test email.</strong> Below is a sample invoice for demonstration purposes.</p>
          </div>
          ${invoiceHtml}
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;" />
          <p style="color: #999; font-size: 12px; text-align: center;">
            This is a test email from the HESS Consortium system.
          </p>
        </div>
      `;

      const { data, error } = await supabase.functions.invoke('centralized-email-delivery', {
        body: {
          type: 'test',
          to: testEmailData.to.trim(),
          subject: testEmailData.subject.trim() || 'HESS Consortium - Test Invoice',
          data: {
            message: emailContent,
            test_id: Date.now().toString(),
            from_email: 'support@members.hessconsortium.app',
            timestamp: new Date().toISOString()
          }
        }
      });

      if (error) {
        console.error('Test invoice email error:', error);
        setTestEmailResult({
          success: false,
          message: error.message || 'Failed to send test invoice'
        });
        toast({
          title: 'Test Invoice Failed',
          description: error.message || 'Failed to send test invoice',
          variant: 'destructive',
        });
      } else {
        setTestEmailResult({
          success: true,
          message: data.message || 'Test invoice sent successfully',
          timestamp: data.timestamp,
          emailId: data.emailId
        });

        toast({
          title: 'Test Invoice Sent',
          description: `Test invoice sent to ${testEmailData.to}`,
        });
      }
    } catch (error: any) {
      console.error('Test invoice email error:', error);
      setTestEmailResult({
        success: false,
        message: error.message || 'An unexpected error occurred'
      });
      toast({
        title: 'Test Invoice Failed',
        description: error.message || 'An unexpected error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsTestEmailLoading(false);
    }
  };

  // Send overdue reminder
  const handleSendOverdueReminder = async (organization: any) => {
    setSendingReminders(prev => new Set([...prev, organization.id]));
    
    try {
      // Find the latest invoice for this organization
      const orgInvoices = invoices.filter(inv => inv.organization_id === organization.id);
      const latestInvoice = orgInvoices.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

      const { data, error } = await supabase.functions.invoke('centralized-email-delivery', {
        body: {
          type: 'overdue_reminder',
          to: organization.email,
          subject: `HESS Consortium - Payment Reminder for ${organization.name}`,
          data: {
            organization_name: organization.name,
            invoice_number: latestInvoice?.invoice_number || 'N/A',
            amount: latestInvoice?.amount || '0',
            due_date: latestInvoice?.due_date || new Date().toLocaleDateString(),
            invoice_data: latestInvoice || null
          }
        }
      });

      if (error) throw error;

      toast({
        title: 'Reminder sent',
        description: `Overdue payment reminder sent to ${organization.name}`,
      });
    } catch (error: any) {
      console.error('Error sending reminder:', error);
      toast({
        title: 'Failed to send reminder',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSendingReminders(prev => {
        const newSet = new Set(prev);
        newSet.delete(organization.id);
        return newSet;
      });
    }
  };

  // Print overdue list
  const handlePrintOverdueList = () => {
    const printContent = `
      <html>
        <head>
          <title>Overdue Organizations Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; border-bottom: 2px solid #ddd; padding-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            th { background-color: #f5f5f5; font-weight: bold; }
            .overdue { color: #dc2626; font-weight: bold; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <h1>Overdue Organizations Report</h1>
          <p>Generated on: ${format(new Date(), 'PPP')}</p>
          <p>Total overdue organizations: ${overdueOrganizations.length}</p>
          
          <table>
            <thead>
              <tr>
                <th>Organization Name</th>
                <th>Email</th>
                <th>Membership End Date</th>
                <th>Annual Fee</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${overdueOrganizations.map(org => `
                <tr>
                  <td>${org.name}</td>
                  <td>${org.email || 'N/A'}</td>
                  <td class="overdue">${org.membership_end_date ? format(new Date(org.membership_end_date), 'MMM dd, yyyy') : 'N/A'}</td>
                  <td>$${org.annual_fee_amount?.toLocaleString() || '0'}</td>
                  <td class="overdue">${org.membership_status}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          <div class="footer">
            <p>HESS Consortium - Membership Fee Management System</p>
          </div>
        </body>
      </html>
    `;
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const generatePDFReport = () => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    
    // Title
    pdf.setFontSize(20);
    pdf.text('Membership Fees Report', pageWidth / 2, 20, { align: 'center' });
    
    // Report date
    pdf.setFontSize(10);
    pdf.text(`Generated on: ${format(new Date(), 'MMMM dd, yyyy')}`, pageWidth / 2, 30, { align: 'center' });
    
    // Summary statistics
    pdf.setFontSize(14);
    pdf.text('Summary Statistics', 20, 50);
    
    const summaryData = [
      ['Total Organizations', stats.totalOrganizations.toString()],
      ['Total Annual Revenue', `$${stats.totalRevenue.toLocaleString()}`],
      ['Active Memberships', stats.paidFees.toString()],
      ['Pending Memberships', stats.pendingFees.toString()],
      ['Overdue Renewals', stats.overdueRenewals.toString()],
      ['Average Fee Amount', `$${stats.averageFeeAmount.toLocaleString()}`]
    ];
    
    (pdf as any).autoTable({
      head: [['Metric', 'Value']],
      body: summaryData,
      startY: 60,
      theme: 'striped',
      headStyles: { fillColor: [66, 139, 202] }
    });
    
    // Detailed organization data
    const finalY = (pdf as any).lastAutoTable.finalY + 20;
    pdf.setFontSize(14);
    pdf.text('Organization Details', 20, finalY);
    
    const organizationData = organizations.map(org => [
      org.name,
      org.membership_status,
      `$${org.annual_fee_amount || 0}`,
      org.membership_start_date || 'Not set',
      org.membership_end_date || 'Not set'
    ]);
    
    (pdf as any).autoTable({
      head: [['Organization', 'Status', 'Annual Fee', 'Start Date', 'End Date']],
      body: organizationData,
      startY: finalY + 10,
      theme: 'striped',
      headStyles: { fillColor: [66, 139, 202] }
    });
    
    pdf.save('membership-fees-report.pdf');
  };

  if (loading) {
    return (
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <main className="flex-1 flex items-center justify-center">
            <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
          </main>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 p-8">
          <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-foreground">Membership Fees & Invoices</h1>
                <p className="text-muted-foreground mt-2">
                  Manage membership fees, generate invoices, and track payment status
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  onClick={generatePDFReport}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export Report
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setTemplateEditorOpen(true)}
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Invoice Templates
                </Button>
              </div>
            </div>

            {/* Stats Overview */}
            {/* Redesigned Statistics Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
              {/* Organizations Card */}
              <Card
                className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-50 border-blue-100/50 hover:shadow-md hover:shadow-blue-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setDrilldownType('organizations')}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-indigo-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg shadow-md">
                      <Users className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-blue-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-gray-900 mb-1">{stats.totalOrganizations}</div>
                    <div className="text-xs font-medium text-blue-600">Organizations</div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Revenue Card */}
              <Card
                className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-green-50 border-emerald-100/50 hover:shadow-md hover:shadow-emerald-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setDrilldownType('revenue')}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-green-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-emerald-500 to-green-600 rounded-lg shadow-md">
                      <DollarSign className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-emerald-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-gray-900 mb-1">${stats.totalRevenue.toLocaleString()}</div>
                    <div className="text-xs font-medium text-emerald-600">Total Revenue</div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Active Card */}
              <Card
                className="relative overflow-hidden bg-gradient-to-br from-green-50 via-white to-emerald-50 border-green-100/50 hover:shadow-md hover:shadow-green-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setDrilldownType('active')}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-emerald-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg shadow-md">
                      <CheckSquare className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-green-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-green-700 mb-1">{stats.paidFees}</div>
                    <div className="text-xs font-medium text-green-600">Active</div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Pending Card */}
              <Card 
                className="relative overflow-hidden bg-gradient-to-br from-amber-50 via-white to-yellow-50 border-amber-100/50 hover:shadow-md hover:shadow-amber-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setPendingModalOpen(true)}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-yellow-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-amber-500 to-yellow-600 rounded-lg shadow-md">
                      <TrendingUp className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-amber-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-amber-700 mb-1">{stats.pendingFees}</div>
                    <div className="text-xs font-medium text-amber-600">Pending</div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Overdue Card */}
              <Card 
                className="relative overflow-hidden bg-gradient-to-br from-red-50 via-white to-rose-50 border-red-100/50 hover:shadow-md hover:shadow-red-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setOverdueModalOpen(true)}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-rose-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-red-500 to-rose-600 rounded-lg shadow-md">
                      <FileText className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-red-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-red-700 mb-1">{stats.overdueRenewals}</div>
                    <div className="text-xs font-medium text-red-600">Overdue</div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Average Fee Card */}
              <Card
                className="relative overflow-hidden bg-gradient-to-br from-purple-50 via-white to-violet-50 border-purple-100/50 hover:shadow-md hover:shadow-purple-100/20 transition-all duration-300 hover:scale-105 group cursor-pointer"
                onClick={() => setDrilldownType('average')}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-violet-500/10"></div>
                <CardContent className="relative p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 bg-gradient-to-br from-purple-500 to-violet-600 rounded-lg shadow-md">
                      <DollarSign className="h-4 w-4 text-white" />
                    </div>
                    <div className="text-xs font-medium text-purple-600/80 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      Click to View
                    </div>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-gray-900 mb-1">${stats.averageFeeAmount.toLocaleString()}</div>
                    <div className="text-xs font-medium text-purple-600">Average Fee</div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="invoices">Invoices</TabsTrigger>
                <TabsTrigger value="management">Fee Management</TabsTrigger>
                <TabsTrigger value="prorated">Prorated Fees</TabsTrigger>
                <TabsTrigger value="spreadsheet">Spreadsheet</TabsTrigger>
                <TabsTrigger value="testing">Testing</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                {/* Membership Term Settings */}
                <Card className="mb-6">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5" />
                        Membership Term Settings
                      </CardTitle>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Set the default membership term end date for billing calculations. This affects prorated fee calculations for new members.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <Label htmlFor="default-term-end">Default Membership Term End Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !defaultTermEndDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {defaultTermEndDate ? format(defaultTermEndDate, "PPP") : "Select date"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={defaultTermEndDate}
                              onSelect={(date) => date && setDefaultTermEndDate(date)}
                              initialFocus
                              className="pointer-events-auto"
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <Button onClick={handleSaveDefaultTermEnd} className="mt-6">
                        Save Term End Date
                      </Button>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <p className="text-sm">
                        <strong>Current Setting:</strong> {format(defaultTermEndDate, "MMMM dd, yyyy")}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        New members joining after {format(new Date(defaultTermEndDate.getFullYear() - 1, defaultTermEndDate.getMonth(), defaultTermEndDate.getDate()), "MMMM d, yyyy")} will have their fees prorated from their registration date to this term end date.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Member View Dashboard Items - Remove debug blocks */}
                {(() => {
                  console.log('showMemberViewItems state:', showMemberViewItems);
                  return null; // Don't render anything here anymore since we moved to Index.tsx
                })()}

                {/* Annual Fee Tier Pricing Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                  <Card className="lg:col-span-2">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        Annual Fee Tier Pricing
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label htmlFor="full-member-fee">Full Member Fee ($)</Label>
                          <Input
                            id="full-member-fee"
                            type="number"
                            placeholder="e.g., 1000"
                            value={fullMemberFee}
                            onChange={(e) => setFullMemberFee(e.target.value)}
                          />
                          <p className="text-sm text-muted-foreground">
                            Annual fee for full consortium members
                          </p>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="affiliate-member-fee">Affiliate Member Fee ($)</Label>
                          <Input
                            id="affiliate-member-fee"
                            type="number"
                            placeholder="e.g., 500"
                            value={affiliateMemberFee}
                            onChange={(e) => setAffiliateMemberFee(e.target.value)}
                          />
                          <p className="text-sm text-muted-foreground">
                            Annual fee for affiliate members
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        <div className="space-y-2">
                          <Label htmlFor="stripe-processing-fee">Stripe Processing Fee ($)</Label>
                          <Input
                            id="stripe-processing-fee"
                            type="number"
                            step="0.01"
                            placeholder="e.g., 9.27"
                            value={stripeProcessingFee}
                            onChange={(e) => setStripeProcessingFee(e.target.value)}
                          />
                          <p className="text-sm text-muted-foreground">
                            Amount subtracted from the invoice total when viewing, downloading, printing, or forwarding the ACH/Check version of an invoice.
                          </p>
                        </div>
                      </div>


                      {/* Additional Fee Tiers */}
                      {additionalFeeTiers.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h4 className="text-sm font-medium">Additional Fee Tiers</h4>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {additionalFeeTiers.map((tier) => (
                              <div key={tier.id} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
                                <div className="flex-1">
                                  <div className="font-medium text-sm">{tier.name}</div>
                                  <div className="text-sm text-muted-foreground">${parseFloat(tier.amount).toLocaleString()}</div>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => confirmDeleteFeeTier(tier.id)}
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      <div className="flex justify-between items-center pt-4 border-t">
                        <Button 
                          variant="outline"
                          onClick={() => setAddTierModalOpen(true)}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add Fee Tier
                        </Button>
                        <Button 
                          onClick={handleSaveFeeTiers}
                          disabled={updateSystemSetting.isPending}
                        >
                          {updateSystemSetting.isPending ? "Saving..." : "Save Fee Tiers"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Fee Update Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Settings className="h-5 w-5" />
                        Bulk Fee Updates
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="bulk-fee">Annual Fee Amount ($)</Label>
                        <Input
                          id="bulk-fee"
                          type="number"
                          placeholder="e.g., 1000"
                          value={bulkFeeAmount}
                          onChange={(e) => setBulkFeeAmount(e.target.value)}
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label>Renewal Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !bulkRenewalDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {bulkRenewalDate ? format(bulkRenewalDate, "PPP") : "Select renewal date"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={bulkRenewalDate}
                              onSelect={setBulkRenewalDate}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      
                      <Button 
                        onClick={handleBulkUpdate} 
                        disabled={isUpdating || (!bulkFeeAmount && !bulkRenewalDate)}
                        className="w-full"
                      >
                        {isUpdating ? "Updating..." : "Update All Organizations"}
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Quick Actions */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" />
                        Quick Actions
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 gap-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" className="w-full">
                              <Plus className="h-4 w-4 mr-2" />
                              Create Invoice
                              <ChevronDown className="h-4 w-4 ml-2" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent className="w-full">
                            <DropdownMenuItem 
                              onClick={() => {
                                setSelectedInvoice(null);
                                setBulkMode(false);
                                setDialogOpen(true);
                              }}
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              Individual Invoice
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => {
                                setSelectedInvoice(null);
                                setBulkMode(true);
                                setDialogOpen(true);
                              }}
                            >
                              <Users className="h-4 w-4 mr-2" />
                              Bulk for All Organizations
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>

                        <Button
                          variant="outline"
                          onClick={() => markAllOrganizationsActive()}
                          className="w-full"
                        >
                          <Building2 className="h-4 w-4 mr-2" />
                          Mark All Organizations Active
                        </Button>

                        <Button
                          variant="outline"
                          onClick={markAllInvoicesAsPaid}
                          className="w-full"
                        >
                          <DollarSign className="h-4 w-4 mr-2" />
                          Mark All Invoices Paid
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="invoices">
                <div className="space-y-6">
                  <ScheduledEmailBatches />
                  {/* Search and Filters */}
                  <div className="flex gap-4">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                      <Input
                        placeholder="Search invoices..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <div className="relative w-48">
                      <CalendarIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                      <Input
                        type="date"
                        placeholder="Filter by date..."
                        value={dateSearch}
                        onChange={(e) => setDateSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    <Button variant="outline" onClick={() => void fetchInvoices()}>
                      Refresh invoices
                    </Button>
                  </div>

                  {/* Invoices List */}
                  <div className="space-y-4">
                    {filteredInvoices.map((invoice) => (
                      <Card 
                        key={invoice.id} 
                        className="cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => {
                          setSelectedInvoice(invoice);
                          setBulkMode(false);
                          setDialogOpen(true);
                        }}
                      >
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              <FileText className="h-8 w-8 text-primary" />
                              <div>
                                <div className="flex items-center space-x-2">
                                  <h3 className="font-semibold text-lg">{invoice.invoice_number}</h3>
                                  <Badge className={getStatusColor(invoice.status)}>
                                    {invoice.status}
                                  </Badge>
                                </div>
                                <div className="flex items-center space-x-4 text-sm text-muted-foreground mt-1">
                                  {invoice.organizations && (
                                    <div className="flex items-center">
                                      <Building2 className="h-4 w-4 mr-1" />
                                      {invoice.organizations.name}
                                    </div>
                                  )}
                                  <div className="flex items-center">
                                    <CalendarIcon className="h-4 w-4 mr-1" />
                                    Due: {format(new Date(invoice.due_date), 'MMM dd, yyyy')}
                                  </div>
                                  {invoice.sent_date && (
                                    <div className="flex items-center">
                                      <Mail className="h-4 w-4 mr-1" />
                                      Sent: {format(new Date(invoice.sent_date), 'MMM dd, yyyy')}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex items-center space-x-4">
                              <div className="text-right">
                                <div className="flex items-center text-2xl font-bold">
                                  <DollarSign className="h-5 w-5" />
                                  {invoice.prorated_amount ? invoice.prorated_amount.toLocaleString() : invoice.amount.toLocaleString()}
                                </div>
                                {invoice.prorated_amount && (
                                  <div className="text-sm text-muted-foreground line-through">
                                    ${invoice.amount.toLocaleString()}
                                  </div>
                                )}
                              </div>
                              
                              <div className="flex space-x-2">
                                {invoice.status === 'draft' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => handleSendInvoice(invoice.id, e)}
                                  >
                                    <Send className="h-4 w-4 mr-1" />
                                    Send
                                  </Button>
                                )}
                                {(invoice.status === 'sent' || invoice.status === 'overdue') && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={(e) => handleResendInvoice(invoice.id, e)}
                                      disabled={resendInvoice.isPending}
                                    >
                                      <Mail className="h-4 w-4 mr-1" />
                                      Send Again
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={(e) => openSendToDialog(invoice, e)}
                                      disabled={resendInvoice.isPending}
                                      title="Send this invoice to a different email address"
                                    >
                                      <Send className="h-4 w-4 mr-1" />
                                      Send to…
                                    </Button>
                                    <Button
                                      size="sm"
                                      onClick={(e) => handleMarkAsPaid(invoice.id, e)}
                                    >
                                      <DollarSign className="h-4 w-4 mr-1" />
                                      Mark Paid
                                    </Button>
                                   </>
                                 )}
                                 {invoice.status === 'paid' && (
                                   <Button
                                     size="sm"
                                     variant="outline"
                                     onClick={(e) => handleMarkAsUnpaid(invoice.id, e)}
                                     title="Reverse the paid status for this invoice"
                                   >
                                     <X className="h-4 w-4 mr-1" />
                                     Mark Unpaid
                                   </Button>
                                 )}
                                {invoice.status === 'draft' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => openSendToDialog(invoice, e)}
                                    disabled={resendInvoice.isPending}
                                    title="Send this invoice to an alternate email address"
                                  >
                                    <Send className="h-4 w-4 mr-1" />
                                    Send to…
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={(e) => handleDeleteInvoice(invoice.id, e)}
                                >
                                  <Trash2 className="h-4 w-4 mr-1" />
                                  Delete
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedInvoice(invoice);
                                    setBulkMode(false);
                                    setDialogOpen(true);
                                  }}
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                          
                          {invoice.notes && (
                            <div className="mt-3 pt-3 border-t">
                              <p className="text-sm text-muted-foreground">{invoice.notes}</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {filteredInvoices.length === 0 && (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-muted-foreground">No invoices found</h3>
                      <p className="text-muted-foreground">
                        Try adjusting your search or create a new invoice.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="management">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Send className="h-5 w-5" />
                      Generate Invoices for Selected Organizations
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Search Field */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
                      <Input
                        placeholder="Search organizations by name, email, or status..."
                        value={organizationSearchTerm}
                        onChange={(e) => setOrganizationSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-6 flex-wrap">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="selectAll"
                            checked={selectedOrganizations.size === filteredOrganizations.length && filteredOrganizations.length > 0}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedOrganizations(new Set(filteredOrganizations.map(org => org.id)));
                              } else {
                                setSelectedOrganizations(new Set());
                              }
                            }}
                          />
                          <Label htmlFor="selectAll" className="text-sm font-medium">
                            Select All Organizations ({filteredOrganizations.length}{organizationSearchTerm && ` of ${organizations.length}`})
                          </Label>
                        </div>
                        {(() => {
                          const unpaidOrgs = filteredOrganizations.filter(org => getPaymentStatus(org.id) === 'pending');
                          const allUnpaidSelected = unpaidOrgs.length > 0 && unpaidOrgs.every(org => selectedOrganizations.has(org.id));
                          return (
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id="selectAllUnpaid"
                                checked={allUnpaidSelected}
                                onCheckedChange={(checked) => {
                                  setSelectedOrganizations(prev => {
                                    const next = new Set(prev);
                                    if (checked) {
                                      unpaidOrgs.forEach(org => next.add(org.id));
                                    } else {
                                      unpaidOrgs.forEach(org => next.delete(org.id));
                                    }
                                    return next;
                                  });
                                }}
                                disabled={unpaidOrgs.length === 0}
                              />
                              <Label htmlFor="selectAllUnpaid" className="text-sm font-medium">
                                Select All Unpaid ({unpaidOrgs.length})
                              </Label>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex items-center space-x-2">
                        <Label className="text-sm font-medium">Set Fee Tier for Selected:</Label>
                        <DropdownMenu key={`fee-tiers-${additionalFeeTiers.length}-${fullMemberFee}-${affiliateMemberFee}`}>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" disabled={selectedOrganizations.size === 0}>
                              Set Fee Tier
                              <ChevronDown className="h-4 w-4 ml-1" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => {
                              const newTiers = { ...organizationFeeTiers };
                              selectedOrganizations.forEach(orgId => {
                                newTiers[orgId] = 'full';
                              });
                              setOrganizationFeeTiers(newTiers);
                            }}>
                              Full Member (${fullMemberFee})
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => {
                              const newTiers = { ...organizationFeeTiers };
                              selectedOrganizations.forEach(orgId => {
                                newTiers[orgId] = 'affiliate';
                              });
                              setOrganizationFeeTiers(newTiers);
                            }}>
                              Affiliate (${affiliateMemberFee})
                            </DropdownMenuItem>
                            {additionalFeeTiers.map((tier) => (
                              <DropdownMenuItem 
                                key={tier.id}
                                onClick={() => {
                                  const newTiers = { ...organizationFeeTiers };
                                  selectedOrganizations.forEach(orgId => {
                                    newTiers[orgId] = tier.id;
                                  });
                                  setOrganizationFeeTiers(newTiers);
                                }}
                              >
                                {tier.name} (${parseFloat(tier.amount).toLocaleString()})
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Button 
                          variant="default" 
                          size="sm" 
                          disabled={selectedOrganizations.size === 0 || !Object.keys(organizationFeeTiers).some(orgId => selectedOrganizations.has(orgId)) || isUpdatingFeeTiers}
                          onClick={async () => {
                            setIsUpdatingFeeTiers(true);
                            const results: { successCount: number; failures: string[] } = { successCount: 0, failures: [] };
                            
                            // Count how many orgs have assigned tiers
                            const orgsToUpdate = Array.from(selectedOrganizations).filter(orgId => organizationFeeTiers[orgId]);
                            const total = orgsToUpdate.length;
                            setFeeTierUpdateProgress({ current: 0, total });
                            
                            // Process in batches for better performance
                            const BATCH_SIZE = 10;
                            for (let i = 0; i < orgsToUpdate.length; i += BATCH_SIZE) {
                              const batch = orgsToUpdate.slice(i, i + BATCH_SIZE);
                              
                              // Process batch in parallel
                              const batchResults = await Promise.allSettled(
                                batch.map(async (orgId) => {
                                  const feeAmount = getFeeAmountForTier(organizationFeeTiers[orgId]);
                                  await updateOrganization(orgId, { annual_fee_amount: feeAmount }, true); // silent mode
                                  return orgId;
                                })
                              );
                              
                              // Count results
                              batchResults.forEach((result, idx) => {
                                if (result.status === 'fulfilled') {
                                  results.successCount++;
                                } else {
                                  const orgName = organizations.find(o => o.id === batch[idx])?.name || batch[idx];
                                  results.failures.push(orgName);
                                }
                              });
                              
                              setFeeTierUpdateProgress({ current: Math.min(i + BATCH_SIZE, total), total });
                            }
                            
                            const clearedTiers = { ...organizationFeeTiers };
                            selectedOrganizations.forEach(orgId => {
                              delete clearedTiers[orgId];
                            });
                            setOrganizationFeeTiers(clearedTiers);
                            setIsUpdatingFeeTiers(false);
                            setFeeTierUpdateResults(results);
                          }}
                        >
                          {isUpdatingFeeTiers ? (
                            <>
                              <svg className="animate-spin h-4 w-4 mr-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              {feeTierUpdateProgress.total > 0 
                                ? `${Math.round((feeTierUpdateProgress.current / feeTierUpdateProgress.total) * 100)}%`
                                : 'Processing...'}
                            </>
                          ) : (
                            <>
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Save
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={selectedOrganizations.size === 0 || isMarkingPaid}
                          onClick={async () => {
                            const selectedIds = Array.from(selectedOrganizations);

                            // Always read FRESH invoice data from the DB so we don't create
                            // duplicate paid invoices when the local cache is stale.
                            setIsMarkingPaid(true);
                            const { data: freshInvoices, error: freshErr } = await supabase
                              .from('invoices')
                              .select('id, organization_id, status, created_at')
                              .in('organization_id', selectedIds)
                              .order('created_at', { ascending: false });

                            if (freshErr) {
                              setIsMarkingPaid(false);
                              toast({ title: 'Error', description: freshErr.message, variant: 'destructive' });
                              return;
                            }

                            // Classify each selected org: already paid / has unpaid invoice / no invoice
                            type Bucket = { orgId: string; unpaidInvoiceId?: string; alreadyPaid?: boolean };
                            const buckets: Bucket[] = selectedIds.map(orgId => {
                              const orgInvoices = (freshInvoices || []).filter(inv => inv.organization_id === orgId);
                              if (orgInvoices.length === 0) return { orgId };
                              const latest = orgInvoices[0]; // already sorted desc
                              if (latest.status === 'paid') return { orgId, alreadyPaid: true };
                              const unpaid = orgInvoices.find(i => i.status !== 'paid');
                              return { orgId, unpaidInvoiceId: unpaid?.id };
                            });


                            const toMarkExisting = buckets.filter(b => b.unpaidInvoiceId);
                            const toCreatePaid = buckets.filter(b => !b.unpaidInvoiceId && !b.alreadyPaid);
                            const alreadyPaidCount = buckets.filter(b => b.alreadyPaid).length;
                            const totalActions = toMarkExisting.length + toCreatePaid.length;

                            if (totalActions === 0) {
                              setIsMarkingPaid(false);
                              toast({
                                title: 'Nothing to update',
                                description: `All ${alreadyPaidCount} selected organization(s) are already marked paid.`,
                              });
                              return;
                            }

                            if (!window.confirm(
                              `Mark ${totalActions} organization(s) as paid via external gateway?\n` +
                              `• ${toMarkExisting.length} existing invoice(s) will be marked paid\n` +
                              `• ${toCreatePaid.length} paid-status invoice(s) will be created (no email sent)` +
                              `${alreadyPaidCount > 0 ? `\n• ${alreadyPaidCount} already paid — skipped` : ''}`
                            )) {
                              setIsMarkingPaid(false);
                              return;
                            }

                            let successCount = 0;
                            const failures: string[] = [];
                            const nowIso = new Date().toISOString();
                            const today = nowIso.slice(0, 10);
                            const invoicePeriod = getCurrentInvoicePeriod(defaultTermEndDate);

                            const BATCH_SIZE = 10;

                            // 1) Mark existing unpaid invoices as paid
                            for (let i = 0; i < toMarkExisting.length; i += BATCH_SIZE) {
                              const batch = toMarkExisting.slice(i, i + BATCH_SIZE);
                              const results = await Promise.allSettled(
                                batch.map(b => markAsPaid(b.unpaidInvoiceId!))
                              );
                              results.forEach((r, idx) => {
                                if (r.status === 'fulfilled') successCount++;
                                else failures.push(organizations.find(o => o.id === batch[idx].orgId)?.name || batch[idx].orgId);
                              });
                            }

                            // 2) Create paid invoice records for orgs with no invoice (no email send)
                            for (let i = 0; i < toCreatePaid.length; i += BATCH_SIZE) {
                              const batch = toCreatePaid.slice(i, i + BATCH_SIZE);
                              const rows = batch.map(b => {
                                const org = organizations.find(o => o.id === b.orgId);
                                const feeTier = organizationFeeTiers[b.orgId];
                                const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
                                const amount = tierAmount || org?.annual_fee_amount || 1000;
                                return {
                                  organization_id: b.orgId,
                                  invoice_number: `EXT-${Date.now()}-${b.orgId.slice(-6)}`,
                                  amount,
                                  invoice_date: today,
                                  due_date: today,
                                  period_start_date: invoicePeriod.start,
                                  period_end_date: invoicePeriod.end,
                                  status: 'paid' as const,
                                  paid_date: nowIso,
                                  payment_source: 'external_gateway',
                                  notes: 'Marked paid — payment received via external conference gateway.',
                                };
                              });
                              const { data, error } = await supabase.from('invoices').insert(rows).select('id, organization_id');
                              if (error) {
                                batch.forEach(b => failures.push(organizations.find(o => o.id === b.orgId)?.name || b.orgId));
                              } else {
                                successCount += data?.length || 0;
                                // Notify Conference Hub (non-blocking) for each created paid invoice
                                (data || []).forEach((row: any) => {
                                  const orgName = organizations.find(o => o.id === row.organization_id)?.name || '';
                                  supabase.functions.invoke('notify-payment-status', {
                                    body: {
                                      invoice_id: row.id,
                                      organization_name: orgName,
                                      status: 'paid',
                                      paid_date: nowIso,
                                    }
                                  }).catch(() => { /* non-critical */ });
                                  // Issue conference registration code (non-blocking, gated by flag)
                                  supabase.functions.invoke('issue-conference-registration-code', {
                                    body: {
                                      invoice_id: row.id,
                                      organization_id: row.organization_id,
                                    }
                                  }).catch(() => { /* non-critical */ });
                                });
                              }
                            }

                            // Give Postgres/PostgREST a moment to surface the writes, then refetch twice
                            // to ensure the local invoices state reflects the latest paid status.
                            await new Promise(r => setTimeout(r, 600));
                            await fetchInvoices();
                            await new Promise(r => setTimeout(r, 400));
                            await fetchInvoices();
                            setSelectedOrganizations(new Set());
                            setIsMarkingPaid(false);
                            toast({
                              title: 'Mark as Paid Complete',
                              description:
                                `${successCount} marked paid` +
                                `${failures.length ? `, ${failures.length} failed` : ''}` +
                                `${alreadyPaidCount > 0 ? `, ${alreadyPaidCount} already paid` : ''}.`,
                              variant: failures.length ? 'destructive' : 'default'
                            });
                          }}

                        >
                          {isMarkingPaid ? (
                            <>
                              <svg className="animate-spin h-4 w-4 mr-1" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                              </svg>
                              Marking...
                            </>
                          ) : (
                            <>
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Mark Selected as Paid
                            </>
                          )}
                        </Button>
                      </div>
                    </div>

                    
                    <div className="max-h-96 overflow-y-auto space-y-2 border rounded-md p-4">
                      <div className="grid grid-cols-12 gap-2 p-2 font-medium text-sm text-muted-foreground border-b">
                        <div className="col-span-1"></div>
                        <div className="col-span-4">Organization</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-2">Current Fee</div>
                        <div className="col-span-2">Assigned Tier</div>
                        <div className="col-span-1">Payment Status</div>
                      </div>
                      {filteredOrganizations.map((org) => (
                        <div key={org.id} className="grid grid-cols-12 gap-2 items-center p-2 hover:bg-gray-50 rounded">
                          <div className="col-span-1">
                            <Checkbox
                              id={`org-${org.id}`}
                              checked={selectedOrganizations.has(org.id)}
                              onCheckedChange={(checked) => handleSelectOrganization(org.id, checked as boolean)}
                            />
                          </div>
                          <div className="col-span-4">
                            <Label htmlFor={`org-${org.id}`} className="text-sm cursor-pointer">
                              {org.name}
                            </Label>
                          </div>
                          <div className="col-span-2">
                            <Badge className={getStatusColor(org.membership_status)}>
                              {org.membership_status}
                            </Badge>
                          </div>
                          <div className="col-span-2">
                            <span className="text-sm">
                              ${organizationFeeTiers[org.id] ? 
                                getFeeAmountForTier(organizationFeeTiers[org.id]).toLocaleString() : 
                                (org.annual_fee_amount?.toLocaleString() || '1,000')}
                            </span>
                          </div>
                          <div className="col-span-2">
                            <Badge variant={organizationFeeTiers[org.id] ? "default" : "secondary"} className="text-xs">
                              {organizationFeeTiers[org.id] ? getTierDisplayName(organizationFeeTiers[org.id]) : 'No Tier Set'}
                            </Badge>
                          </div>
                          <div className="col-span-1">
                            <Badge className={getStatusColor(getPaymentStatus(org.id))}>
                              {getPaymentStatus(org.id)}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Prorating Review Section */}
                    {selectedOrganizations.size > 0 && (
                      <Card className="mt-4">
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5" />
                            Review Invoice Amounts Before Sending
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            <div className="text-sm text-muted-foreground mb-3">
                              Review and adjust invoice amounts for selected organizations. Organizations that joined mid-year are automatically calculated with prorated fees.
                            </div>
                            
                            <div className="grid grid-cols-12 gap-2 p-3 font-medium text-sm text-muted-foreground border-b">
                              <div className="col-span-3">Organization</div>
                              <div className="col-span-2">Status</div>
                              <div className="col-span-2">Standard Fee</div>
                              <div className="col-span-2">Invoice Amount</div>
                              <div className="col-span-2">Proration Details</div>
                              <div className="col-span-1">Actions</div>
                            </div>
                            
                            <div className="max-h-64 overflow-y-auto space-y-2">
                              {Array.from(selectedOrganizations).map(orgId => {
                                const org = organizations.find(o => o.id === orgId);
                                if (!org) return null;
                                
                                const proratedAmount = getProratedAmount(orgId);
                                const feeTier = organizationFeeTiers[orgId];
                                const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
                                const standardFee = tierAmount || org.annual_fee_amount || 1000;
                                const invoiceAmount = proratedAmount || standardFee;
                                
                                const needsProration = org.membership_start_date && (() => {
                                  const startDate = new Date(org.membership_start_date);
                                  const currentYear = new Date().getFullYear();
                                  const startYear = startDate.getFullYear();
                                  const yearStart = new Date(startYear, 0, 1);
                                  return startDate > yearStart && (startYear === currentYear || startYear === currentYear);
                                })();
                                
                                const calculatedProrated = needsProration && org.membership_start_date 
                                  ? calculateProratedFee(org.membership_start_date, standardFee, standardRenewalDate)
                                  : null;
                                
                                return (
                                  <div key={orgId} className="grid grid-cols-12 gap-2 items-center p-3 border rounded-lg hover:bg-gray-50">
                                    <div className="col-span-3">
                                      <div>
                                        <p className="font-medium text-sm">{org.name}</p>
                                        <p className="text-xs text-muted-foreground">{org.email}</p>
                                      </div>
                                    </div>
                                    <div className="col-span-2">
                                      <Badge className={getStatusColor(org.membership_status)}>
                                        {org.membership_status}
                                      </Badge>
                                    </div>
                                    <div className="col-span-2">
                                      <span className="text-sm font-medium">
                                        ${standardFee.toLocaleString()}
                                      </span>
                                      {feeTier && (
                                        <div className="text-xs text-muted-foreground">
                                          {getTierDisplayName(feeTier)}
                                        </div>
                                      )}
                                    </div>
                                    <div className="col-span-2">
                                      <div className="flex items-center space-x-2">
                                        <Input
                                          type="number"
                                          value={invoiceAmount}
                                          onChange={(e) => {
                                            const newAmount = parseFloat(e.target.value) || 0;
                                            updateProratedFee(orgId, newAmount);
                                          }}
                                          className="w-20 h-8 text-sm"
                                          min="0"
                                          step="1"
                                        />
                                        {invoiceAmount !== standardFee && (
                                          <Badge variant="secondary" className="text-xs">
                                            {Math.round((invoiceAmount / standardFee) * 100)}%
                                          </Badge>
                                        )}
                                      </div>
                                    </div>
                                    <div className="col-span-2">
                                      {needsProration ? (
                                        <div className="text-xs">
                                          <div className="text-muted-foreground">
                                            Started: {format(new Date(org.membership_start_date!), 'MMM dd, yyyy')}
                                          </div>
                                          {calculatedProrated && (
                                            <div className="text-green-600 font-medium">
                                              Suggested: ${calculatedProrated.toLocaleString()}
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-xs text-muted-foreground">Full year</span>
                                      )}
                                    </div>
                                    <div className="col-span-1">
                                      {needsProration && calculatedProrated && invoiceAmount !== calculatedProrated && (
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => updateProratedFee(orgId, calculatedProrated)}
                                          className="h-6 px-2 text-xs"
                                          disabled={updatingProrated.has(orgId)}
                                        >
                                          Use Calc
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            
                            <div className="border-t pt-3">
                              <div className="flex justify-between items-center text-sm">
                                <div className="space-y-1">
                                  <div>
                                    <span className="font-medium">Total Standard Fees: </span>
                                    <span>${Array.from(selectedOrganizations).reduce((sum, orgId) => {
                                      const org = organizations.find(o => o.id === orgId);
                                      if (!org) return sum;
                                      const feeTier = organizationFeeTiers[orgId];
                                      const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
                                      return sum + (tierAmount || org.annual_fee_amount || 1000);
                                    }, 0).toLocaleString()}</span>
                                  </div>
                                  <div>
                                    <span className="font-medium">Total Invoice Amounts: </span>
                                    <span className="text-green-600">${Array.from(selectedOrganizations).reduce((sum, orgId) => {
                                      const org = organizations.find(o => o.id === orgId);
                                      if (!org) return sum;
                                      const proratedAmount = getProratedAmount(orgId);
                                      const feeTier = organizationFeeTiers[orgId];
                                      const tierAmount = feeTier ? getFeeAmountForTier(feeTier) : null;
                                      const standardFee = tierAmount || org.annual_fee_amount || 1000;
                                      return sum + (proratedAmount || standardFee);
                                    }, 0).toLocaleString()}</span>
                                  </div>
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {Array.from(selectedOrganizations).filter(orgId => {
                                    const org = organizations.find(o => o.id === orgId);
                                    return org?.membership_start_date && (() => {
                                      const startDate = new Date(org.membership_start_date);
                                      const currentYear = new Date().getFullYear();
                                      const startYear = startDate.getFullYear();
                                      const yearStart = new Date(startYear, 0, 1);
                                      return startDate > yearStart && (startYear === currentYear);
                                    })();
                                  }).length} organization{Array.from(selectedOrganizations).filter(orgId => {
                                    const org = organizations.find(o => o.id === orgId);
                                    return org?.membership_start_date;
                                  }).length !== 1 ? 's' : ''} eligible for proration
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    <div className="flex justify-between items-center pt-4 border-t">
                      <p className="text-sm text-muted-foreground">
                        {selectedOrganizations.size} organization{selectedOrganizations.size !== 1 ? 's' : ''} selected
                        {organizationSearchTerm && ` (${filteredOrganizations.length} shown of ${organizations.length} total)`}
                      </p>
                      <div className="flex space-x-2">
                        <Button 
                          variant="outline"
                          onClick={() => {
                            if (selectedOrganizations.size > 0) {
                              const firstOrgId = Array.from(selectedOrganizations)[0];
                              const org = organizations.find(o => o.id === firstOrgId);
                              if (org) {
                                setPreviewOrganization(org);
                                setPreviewDialogOpen(true);
                              }
                            }
                          }}
                          disabled={selectedOrganizations.size === 0}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Preview Invoice
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleSendSelectedInvoices(true)}
                          disabled={selectedOrganizations.size === 0 || isSendingInvoices}
                        >
                          <Mail className="h-4 w-4 mr-2" />
                          Resend Existing Invoice Emails
                        </Button>
                        <Button 
                          onClick={() => handleSendSelectedInvoices(false)}
                          disabled={selectedOrganizations.size === 0 || isSendingInvoices}
                        >
                          {isSendingInvoices ? "Sending Invoices..." : "Create & Send Selected Invoices"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="prorated">
                <div className="space-y-6">
                  {/* Standard Renewal Date Setting */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5" />
                        Standard Renewal Date Configuration
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Standard Annual Renewal Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal max-w-sm",
                                !standardRenewalDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {standardRenewalDate ? format(standardRenewalDate, "PPP") : "Select renewal date"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={standardRenewalDate}
                              onSelect={(date) => date && setStandardRenewalDate(date)}
                              initialFocus
                              className="pointer-events-auto"
                            />
                          </PopoverContent>
                        </Popover>
                        <p className="text-sm text-muted-foreground">
                          This date is used to calculate prorated fees for organizations that join mid-year.
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Organizations Needing Prorated Fees */}
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <CardTitle className="flex items-center gap-2">
                          <DollarSign className="h-5 w-5" />
                          Organizations Needing Prorated Fees
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Label htmlFor="prorationEnabled" className="text-sm font-medium">
                            {prorationEnabled ? 'Prorated fees enabled' : 'Prorated fees disabled'}
                          </Label>
                          <Switch
                            id="prorationEnabled"
                            checked={prorationEnabled}
                            onCheckedChange={setProrationEnabled}
                          />
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className="text-muted-foreground hover:text-foreground transition-colors"
                                  aria-label="How proration works"
                                >
                                  <HelpCircle className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="bottom" className="max-w-xs">
                                <p className="text-xs leading-relaxed">
                                  Proration charges a partial annual fee based on the number of days between an organization's
                                  membership start date and the membership year end date (June 30), with a minimum of 25% of the
                                  annual fee. It is applied automatically when generating invoices for organizations whose
                                  start date falls after the membership year begins. Toggle off to bill the full annual fee instead.
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </div>
                      </div>
                      {!prorationEnabled && (
                        <p className="text-xs text-muted-foreground mt-2">
                          Proration is turned off. Selected organizations will be billed the full annual fee instead of a prorated amount.
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {(() => {
                        const orgsNeedingProration = getOrganizationsNeedingProration();
                        
                        if (orgsNeedingProration.length === 0) {
                          return (
                            <div className="text-center py-12">
                              <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                              <h3 className="text-lg font-medium text-muted-foreground">No organizations need proration</h3>
                              <p className="text-muted-foreground">
                                All organizations have full-year memberships or no start dates set.
                              </p>
                            </div>
                          );
                        }

                        return (
                          <>
                            <div className="flex justify-between items-center">
                              <p className="text-sm text-muted-foreground">
                                {orgsNeedingProration.length} organization{orgsNeedingProration.length !== 1 ? 's' : ''} need prorated fee calculation
                              </p>
                              <Button 
                                onClick={applyBulkProratedFees}
                                disabled={isUpdating || !prorationEnabled}
                                variant="outline"
                              >
                                {isUpdating ? "Applying..." : "Apply All Calculated Fees"}
                              </Button>
                            </div>
                            
                            <div className={`space-y-4 ${!prorationEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
                              <div className="grid grid-cols-12 gap-2 p-3 font-medium text-sm text-muted-foreground border-b">
                                <div className="col-span-3">Organization</div>
                                <div className="col-span-2">Start Date</div>
                                <div className="col-span-2">Days Remaining</div>
                                <div className="col-span-2">Annual Fee</div>
                                <div className="col-span-2">Calculated Prorated</div>
                                <div className="col-span-1">Actions</div>
                              </div>
                              
                              {orgsNeedingProration.map((org) => {
                                const customProrated = getProratedAmount(org.id);
                                return (
                                  <div key={org.id} className="grid grid-cols-12 gap-2 items-center p-3 border rounded-lg hover:bg-gray-50">
                                    <div className="col-span-3">
                                      <div>
                                        <p className="font-medium">{org.name}</p>
                                        <Badge className={getStatusColor(org.membership_status)}>
                                          {org.membership_status}
                                        </Badge>
                                      </div>
                                    </div>
                                    <div className="col-span-2">
                                      <span className="text-sm">
                                        {format(new Date(org.membership_start_date!), 'MMM dd, yyyy')}
                                      </span>
                                    </div>
                                    <div className="col-span-2">
                                      <span className="text-sm">
                                        {org.remainingDays} days
                                      </span>
                                    </div>
                                    <div className="col-span-2">
                                      <span className="text-sm font-medium">
                                        ${org.annual_fee_amount?.toLocaleString()}
                                      </span>
                                    </div>
                                    <div className="col-span-2">
                                      <div className="space-y-1">
                                        <div className="text-sm font-medium text-green-600">
                                          ${(customProrated || org.calculatedProratedFee).toLocaleString()}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                          {Math.round(((customProrated || org.calculatedProratedFee) / org.annual_fee_amount!) * 100)}% of annual
                                        </div>
                                      </div>
                                    </div>
                                    <div className="col-span-1">
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button 
                                            variant="ghost" 
                                            size="sm"
                                            disabled={updatingProrated.has(org.id)}
                                          >
                                            <ChevronDown className="h-4 w-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                          <DropdownMenuItem 
                                            onClick={() => {
                                              const newAmount = prompt(
                                                `Enter custom prorated amount for ${org.name}:`,
                                                (customProrated || org.calculatedProratedFee).toString()
                                              );
                                              if (newAmount && !isNaN(Number(newAmount))) {
                                                updateProratedFee(org.id, Number(newAmount));
                                              }
                                            }}
                                          >
                                            Set Custom Amount
                                          </DropdownMenuItem>
                                          <DropdownMenuItem 
                                            onClick={() => updateProratedFee(org.id, org.calculatedProratedFee)}
                                          >
                                            Use Calculated Amount
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        );
                      })()}
                    </CardContent>
                  </Card>

                  {/* Prorated Fee Information */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5" />
                        How Prorated Fees Work
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 text-sm text-muted-foreground">
                        <p>
                          <strong>Prorated fees</strong> are calculated for organizations that join after the membership year has started.
                        </p>
                        <ul className="list-disc list-inside space-y-1 ml-4">
                          <li>Fees are calculated based on the remaining days until the standard renewal date</li>
                          <li>Organizations pay for the portion of the year they'll be members</li>
                          <li>Minimum fee is 25% of the annual amount</li>
                          <li>Custom amounts can be set for special circumstances</li>
                        </ul>
                        <p>
                          <strong>Example:</strong> If an organization joins 6 months into the membership year, 
                          they would pay approximately 50% of the annual fee.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="spreadsheet">
                <div className="space-y-6">
                  {/* Filters */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <CalendarIcon className="h-5 w-5" />
                        Filters
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-4 mb-4">
                        <div className="flex-1">
                          <Label>Payment Status</Label>
                          <Select value={paymentStatusFilter} onValueChange={(value: 'all' | 'paid' | 'unpaid') => setPaymentStatusFilter(value)}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="All Statuses" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All Statuses</SelectItem>
                              <SelectItem value="paid">Paid</SelectItem>
                              <SelectItem value="unpaid">Unpaid</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSpreadsheetStartDate(undefined);
                            setSpreadsheetEndDate(undefined);
                            setPaymentStatusFilter('all');
                          }}
                          className="mt-6"
                        >
                          Clear All Filters
                        </Button>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="flex-1">
                          <Label>Start Date</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full justify-start text-left font-normal",
                                  !spreadsheetStartDate && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {spreadsheetStartDate ? format(spreadsheetStartDate, "PPP") : "Select start date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={spreadsheetStartDate}
                                onSelect={setSpreadsheetStartDate}
                                initialFocus
                                className="pointer-events-auto"
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                        <div className="flex-1">
                          <Label>End Date</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full justify-start text-left font-normal",
                                  !spreadsheetEndDate && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {spreadsheetEndDate ? format(spreadsheetEndDate, "PPP") : "Select end date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={spreadsheetEndDate}
                                onSelect={setSpreadsheetEndDate}
                                initialFocus
                                className="pointer-events-auto"
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Spreadsheet View */}
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                          <FileText className="h-5 w-5" />
                          Membership Fees Spreadsheet
                        </CardTitle>
                        <Button
                          onClick={() => {
                            // Filter organizations by date range and payment status
                            const filteredOrgs = organizations.filter(org => {
                              // Date filter
                              if (spreadsheetStartDate || spreadsheetEndDate) {
                                const endDate = org.membership_end_date ? new Date(org.membership_end_date) : null;
                                if (!endDate) return false;
                                if (spreadsheetStartDate && endDate < spreadsheetStartDate) return false;
                                if (spreadsheetEndDate && endDate > spreadsheetEndDate) return false;
                              }
                              
                              // Payment status filter
                              if (paymentStatusFilter !== 'all') {
                                const orgInvoices = invoices.filter(inv => inv.organization_id === org.id);
                                const hasPaidInvoice = orgInvoices.some(inv => inv.status === 'paid');
                                const isPaid = hasPaidInvoice;
                                
                                if (paymentStatusFilter === 'paid' && !isPaid) return false;
                                if (paymentStatusFilter === 'unpaid' && isPaid) return false;
                              }
                              
                              return true;
                            });

                            // Prepare data for Excel
                            const excelData = filteredOrgs.map(org => {
                              const orgInvoices = invoices.filter(inv => inv.organization_id === org.id);
                              const hasPaidInvoice = orgInvoices.some(inv => inv.status === 'paid');
                              const paymentStatus = hasPaidInvoice ? 'Paid' : 'Unpaid';
                              const contactName = org.profiles
                                ? `${org.profiles.first_name || ''} ${org.profiles.last_name || ''}`.trim()
                                : '';

                              return {
                                'Organization Name': org.name,
                                'Contact Name': contactName,
                                'Email': org.email || '',
                                'Financial System': org.financial_system || '',
                                'Financial Aid': org.financial_aid || '',
                                'HCM/HR': org.hcm_hr || '',
                                'Payroll System': org.payroll_system || '',
                                'Annual Fee': org.annual_fee_amount || 0,
                                'Payment Status': paymentStatus
                              };
                            });

                            // Create workbook
                            const ws = XLSX.utils.json_to_sheet(excelData);
                            const wb = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(wb, ws, 'Membership Fees');

                            // Set column widths
                            const colWidths = [
                              { wch: 35 }, // Organization Name
                              { wch: 25 }, // Contact Name
                              { wch: 30 }, // Email
                              { wch: 30 }, // Financial System
                              { wch: 30 }, // Financial Aid
                              { wch: 30 }, // HCM/HR
                              { wch: 30 }, // Payroll System
                              { wch: 15 }, // Annual Fee
                              { wch: 15 }  // Payment Status
                            ];
                            ws['!cols'] = colWidths;

                            // Generate filename with date range
                            let filename = 'membership-fees';
                            if (spreadsheetStartDate || spreadsheetEndDate) {
                              filename += '_';
                              if (spreadsheetStartDate) {
                                filename += format(spreadsheetStartDate, 'yyyy-MM-dd');
                              }
                              filename += '_to_';
                              if (spreadsheetEndDate) {
                                filename += format(spreadsheetEndDate, 'yyyy-MM-dd');
                              }
                            }
                            filename += '.xlsx';

                            // Download
                            XLSX.writeFile(wb, filename);

                            toast({
                              title: "Success",
                              description: `Exported ${excelData.length} organizations to Excel.`
                            });
                          }}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download Excel
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="border rounded-lg overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead className="bg-muted">
                              <tr>
                                <th className="px-4 py-3 text-left text-sm font-medium">Organization</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Contact Name</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Email</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Financial System</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Financial Aid</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">HCM/HR</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Payroll System</th>
                                <th className="px-4 py-3 text-right text-sm font-medium">Annual Fee</th>
                                <th className="px-4 py-3 text-left text-sm font-medium">Payment Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(() => {
                                // Filter organizations by date range and payment status
                                const filteredOrgs = organizations.filter(org => {
                                  // Date filter
                                  if (spreadsheetStartDate || spreadsheetEndDate) {
                                    const endDate = org.membership_end_date ? new Date(org.membership_end_date) : null;
                                    if (!endDate) return false;
                                    if (spreadsheetStartDate && endDate < spreadsheetStartDate) return false;
                                    if (spreadsheetEndDate && endDate > spreadsheetEndDate) return false;
                                  }
                                  
                                  // Payment status filter
                                  if (paymentStatusFilter !== 'all') {
                                    const orgInvoices = invoices.filter(inv => inv.organization_id === org.id);
                                    const hasPaidInvoice = orgInvoices.some(inv => inv.status === 'paid');
                                    const isPaid = hasPaidInvoice;
                                    
                                    if (paymentStatusFilter === 'paid' && !isPaid) return false;
                                    if (paymentStatusFilter === 'unpaid' && isPaid) return false;
                                  }
                                  
                                  return true;
                                });

                                if (filteredOrgs.length === 0) {
                                  return (
                                    <tr>
                                      <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                                        No organizations found for the selected date range.
                                      </td>
                                    </tr>
                                  );
                                }

                                return filteredOrgs.map((org) => {
                                  const orgInvoices = invoices.filter(inv => inv.organization_id === org.id);
                                  const hasPaidInvoice = orgInvoices.some(inv => inv.status === 'paid');
                                  const paymentStatus = hasPaidInvoice ? 'paid' : 'unpaid';
                                  const contactName = org.profiles
                                    ? `${org.profiles.first_name || ''} ${org.profiles.last_name || ''}`.trim()
                                    : '-';

                                  return (
                                    <tr key={org.id} className="border-t hover:bg-muted/50">
                                      <td className="px-4 py-3">
                                        <div>
                                          <p className="font-medium">{org.name}</p>
                                        </div>
                                      </td>
                                      <td className="px-4 py-3 text-sm">{contactName || '-'}</td>
                                      <td className="px-4 py-3 text-sm">{org.email || '-'}</td>
                                      <td className="px-4 py-3 text-sm">{org.financial_system || '-'}</td>
                                      <td className="px-4 py-3 text-sm">{org.financial_aid || '-'}</td>
                                      <td className="px-4 py-3 text-sm">{org.hcm_hr || '-'}</td>
                                      <td className="px-4 py-3 text-sm">{org.payroll_system || '-'}</td>
                                      <td className="px-4 py-3 text-right font-medium">
                                        ${org.annual_fee_amount?.toLocaleString() || '0'}
                                      </td>
                                      <td className="px-4 py-3">
                                        <Badge className={paymentStatus === 'paid' ? 'bg-green-100 text-green-800 border-green-200' : 'bg-amber-100 text-amber-800 border-amber-200'}>
                                          {paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                                        </Badge>
                                      </td>
                                    </tr>
                                  );
                                });
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div className="mt-4 text-sm text-muted-foreground">
                        Showing {(() => {
                          const filteredOrgs = organizations.filter(org => {
                            // Date filter
                            if (spreadsheetStartDate || spreadsheetEndDate) {
                              const endDate = org.membership_end_date ? new Date(org.membership_end_date) : null;
                              if (!endDate) return false;
                              if (spreadsheetStartDate && endDate < spreadsheetStartDate) return false;
                              if (spreadsheetEndDate && endDate > spreadsheetEndDate) return false;
                            }
                            
                            // Payment status filter
                            if (paymentStatusFilter !== 'all') {
                              const orgInvoices = invoices.filter(inv => inv.organization_id === org.id);
                              const hasPaidInvoice = orgInvoices.some(inv => inv.status === 'paid');
                              const isPaid = hasPaidInvoice;
                              
                              if (paymentStatusFilter === 'paid' && !isPaid) return false;
                              if (paymentStatusFilter === 'unpaid' && isPaid) return false;
                            }
                            
                            return true;
                          });
                          return filteredOrgs.length;
                        })()} of {organizations.length} organizations
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="testing">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Send className="h-5 w-5" />
                      Test Invoice Email
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="test-email">Test Email Address</Label>
                      <Input
                        id="test-email"
                        type="email"
                        placeholder="test@example.com"
                        value={testEmailData.to}
                        onChange={(e) => setTestEmailData(prev => ({ ...prev, to: e.target.value }))}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="test-subject">Subject</Label>
                      <Input
                        id="test-subject"
                        value={testEmailData.subject}
                        onChange={(e) => setTestEmailData(prev => ({ ...prev, subject: e.target.value }))}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="test-message">Message</Label>
                      <Input
                        id="test-message"
                        value={testEmailData.message}
                        onChange={(e) => setTestEmailData(prev => ({ ...prev, message: e.target.value }))}
                      />
                    </div>
                    
                    <Button 
                      onClick={handleSendTestInvoice}
                      disabled={isTestEmailLoading || !testEmailData.to}
                      className="w-full"
                    >
                      {isTestEmailLoading ? "Sending..." : "Send Test Invoice"}
                    </Button>
                    
                    {testEmailResult && (
                      <div className={cn(
                        "p-4 rounded-md",
                        testEmailResult.success 
                          ? "bg-green-50 text-green-700 border border-green-200" 
                          : "bg-red-50 text-red-700 border border-red-200"
                      )}>
                        <p className="font-medium">
                          {testEmailResult.success ? "✅ Success" : "❌ Error"}
                        </p>
                        <p className="text-sm">{testEmailResult.message}</p>
                        {testEmailResult.timestamp && (
                          <p className="text-xs mt-1">Sent at: {testEmailResult.timestamp}</p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          <InvoiceDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            invoice={selectedInvoice}
            bulkMode={bulkMode}
          />

          <InvoiceTemplateEditor
            open={templateEditorOpen}
            onOpenChange={setTemplateEditorOpen}  
          />

          {/* Preview Dialog */}
          <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  Invoice Preview {previewOrganization ? `- ${previewOrganization.name}` : ''}
                </DialogTitle>
              </DialogHeader>
              {previewOrganization && (
                <div className="mt-4">
                  <div className="border rounded-lg p-4 bg-white">
                    <ProfessionalInvoice 
                      invoice={createSampleInvoice(previewOrganization)} 
                    />
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Overdue Organizations Modal */}
          {overdueModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center">
              <div className="bg-white rounded-lg shadow-lg w-[90vw] max-w-4xl max-h-[80vh] overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-red-600" />
                    <h2 className="text-xl font-semibold">Overdue Organizations ({overdueOrganizations.length})</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handlePrintOverdueList}
                    >
                      <Printer className="h-4 w-4 mr-2" />
                      Print List
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setOverdueModalOpen(false)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="p-6 overflow-y-auto max-h-[60vh]">
                  {overdueOrganizations.length === 0 ? (
                    <div className="text-center py-8">
                      <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-green-700">No overdue organizations!</h3>
                      <p className="text-muted-foreground">All organizations are up to date with their memberships.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {overdueOrganizations.map((org) => (
                        <Card key={org.id} className="border-red-100">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <h3 className="font-semibold text-lg">{org.name}</h3>
                                  <Badge className="bg-red-100 text-red-700 border-red-200">
                                    OVERDUE
                                  </Badge>
                                </div>
                                <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                                  <div>
                                    <strong>Email:</strong> {org.email || 'N/A'}
                                  </div>
                                  <div>
                                    <strong>Annual Fee:</strong> ${org.annual_fee_amount?.toLocaleString() || '0'}
                                  </div>
                                  <div>
                                    <strong>Membership End:</strong>{' '}
                                    <span className="text-red-600 font-medium">
                                      {org.membership_end_date ? format(new Date(org.membership_end_date), 'MMM dd, yyyy') : 'N/A'}
                                    </span>
                                  </div>
                                  <div>
                                    <strong>Status:</strong>{' '}
                                    <span className="text-red-600 font-medium capitalize">
                                      {org.membership_status}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              
                              <div className="flex flex-col gap-2 ml-4">
                                <Button
                                  size="sm"
                                  onClick={() => handleSendOverdueReminder(org)}
                                  disabled={sendingReminders.has(org.id) || !org.email}
                                >
                                  {sendingReminders.has(org.id) ? (
                                    "Sending..."
                                  ) : (
                                    <>
                                      <Mail className="h-4 w-4 mr-2" />
                                      Send Reminder
                                    </>
                                  )}
                                </Button>
                                {!org.email && (
                                  <p className="text-xs text-red-600">No email address</p>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Pending Organizations Modal */}
          <PendingOrganizationsModal
            isOpen={pendingModalOpen}
            onClose={() => setPendingModalOpen(false)}
            organizations={organizations}
          />

          {/* Stat Card Drill-down Modal */}
          {(() => {
            if (!drilldownType) return null;
            const activeOrgs = organizations.filter(o => o.membership_status === 'active');

            // Compute paid revenue from invoices marked paid
            const paidRevenue = invoices
              .filter((inv: any) => inv.status === 'paid')
              .reduce((sum: number, inv: any) => sum + Number(inv.prorated_amount ?? inv.amount ?? 0), 0);
            const outstanding = Math.max(stats.totalRevenue - paidRevenue, 0);

            // Determine which orgs have a paid invoice (any period)
            const paidOrgIds = new Set(
              invoices.filter((inv: any) => inv.status === 'paid').map((inv: any) => inv.organization_id)
            );

            if (drilldownType === 'organizations') {
              return (
                <FeeStatsDrilldownModal
                  isOpen
                  onClose={() => setDrilldownType(null)}
                  title="All Organizations"
                  description="Every organization tracked in the fee system."
                  organizations={organizations as any}
                  summary={[
                    { label: 'Total', value: String(stats.totalOrganizations) },
                    { label: 'Active', value: String(stats.paidFees), tone: 'success' },
                    { label: 'Pending', value: String(stats.pendingFees), tone: 'warning' },
                  ]}
                />
              );
            }

            if (drilldownType === 'revenue') {
              const cardFee = Number(fullMemberFee) || 309.27;
              const cardClearingFee = Number(stripeProcessingFee) || 9.27;
              const revenueOrgs = organizations
                .filter(o => (o.annual_fee_amount || 0) > 0)
                .map(o => ({
                  ...o,
                  annual_fee_amount: getMembershipFeeWithoutCardFee(o.annual_fee_amount, cardFee, cardClearingFee),
                  has_paid_invoice: paidOrgIds.has(o.id),
                }));
              const baseTotalBilled = revenueOrgs.reduce((sum, org) => sum + Number(org.annual_fee_amount || 0), 0);
              const basePaidRevenue = invoices
                .filter((inv: any) => inv.status === 'paid')
                .reduce((sum: number, inv: any) => sum + getInvoiceRevenueWithoutCardFee(inv, cardFee, cardClearingFee), 0);
              const baseOutstanding = Math.max(baseTotalBilled - basePaidRevenue, 0);

              return (
                <FeeStatsDrilldownModal
                  isOpen
                  onClose={() => setDrilldownType(null)}
                  title="Total Revenue Breakdown"
                  description="Base annual dues and payments collected, excluding Stripe card clearing fees."
                  organizations={revenueOrgs as any}
                  amountLabel="Annual Fee"
                  showPaymentStatus
                  summary={[
                    { label: 'Annual Total Billed', value: `$${baseTotalBilled.toLocaleString()}` },
                    { label: 'Current Paid Revenue', value: `$${basePaidRevenue.toLocaleString()}`, tone: 'success' },
                    { label: 'Outstanding', value: `$${baseOutstanding.toLocaleString()}`, tone: 'warning' },
                  ]}
                  getAmount={(org) => {
                    return org.annual_fee_amount ? Number(org.annual_fee_amount) : null;
                  }}
                />
              );
            }

            if (drilldownType === 'active') {
              return (
                <FeeStatsDrilldownModal
                  isOpen
                  onClose={() => setDrilldownType(null)}
                  title="Active Organizations"
                  description="Organizations with an active membership status."
                  organizations={activeOrgs as any}
                  summary={[
                    { label: 'Active', value: String(activeOrgs.length), tone: 'success' },
                    {
                      label: 'Paid Invoices',
                      value: String(activeOrgs.filter(o => paidOrgIds.has(o.id)).length),
                      tone: 'success',
                    },
                    {
                      label: 'Unpaid',
                      value: String(activeOrgs.filter(o => !paidOrgIds.has(o.id)).length),
                      tone: 'warning',
                    },
                  ]}
                />
              );
            }

            if (drilldownType === 'average') {
              const orgsWithFees = organizations.filter(o => (o.annual_fee_amount || 0) > 0);
              const amounts = orgsWithFees.map(o => Number(o.annual_fee_amount || 0));
              const min = amounts.length ? Math.min(...amounts) : 0;
              const max = amounts.length ? Math.max(...amounts) : 0;
              return (
                <FeeStatsDrilldownModal
                  isOpen
                  onClose={() => setDrilldownType(null)}
                  title="Average Fee Breakdown"
                  description="Fee amounts across organizations that have an annual fee configured."
                  organizations={orgsWithFees as any}
                  summary={[
                    { label: 'Average', value: `$${Math.round(stats.averageFeeAmount).toLocaleString()}` },
                    { label: 'Lowest', value: `$${min.toLocaleString()}` },
                    { label: 'Highest', value: `$${max.toLocaleString()}` },
                  ]}
                />
              );
            }

            return null;
          })()}


          {/* Delete Fee Tier Confirmation Dialog */}
          <Dialog open={deleteTierConfirmOpen} onOpenChange={setDeleteTierConfirmOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Delete Fee Tier</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Are you sure you want to delete this fee tier? This action cannot be undone. 
                  Any organizations currently assigned to this tier will have their tier assignment removed.
                </p>
                <div className="flex justify-end space-x-2 pt-4">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setDeleteTierConfirmOpen(false);
                      setTierToDelete(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button 
                    variant="destructive" 
                    onClick={handleConfirmDelete}
                  >
                    Delete Tier
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Add Fee Tier Modal */}
          <Dialog open={addTierModalOpen} onOpenChange={setAddTierModalOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Fee Tier</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="tier-name">Tier Name</Label>
                  <Input
                    id="tier-name"
                    placeholder="e.g., Associate Member"
                    value={newTierName}
                    onChange={(e) => setNewTierName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="tier-amount">Annual Fee Amount ($)</Label>
                  <Input
                    id="tier-amount"
                    type="number"
                    placeholder="e.g., 750"
                    value={newTierAmount}
                    onChange={(e) => setNewTierAmount(e.target.value)}
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-4">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setAddTierModalOpen(false);
                      setNewTierName('');
                      setNewTierAmount('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleAddFeeTier}>
                    Add Tier
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Fee Tier Update Results Dialog */}
          <Dialog open={feeTierUpdateResults !== null} onOpenChange={(open) => !open && setFeeTierUpdateResults(null)}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {feeTierUpdateResults?.failures.length === 0 ? (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-yellow-500" />
                  )}
                  Fee Tier Update Complete
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-lg">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span><strong>{feeTierUpdateResults?.successCount || 0}</strong> institution{(feeTierUpdateResults?.successCount || 0) !== 1 ? 's' : ''} updated successfully</span>
                </div>
                
                {feeTierUpdateResults?.failures && feeTierUpdateResults.failures.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-destructive">
                      <X className="h-5 w-5" />
                      <span><strong>{feeTierUpdateResults.failures.length}</strong> failed:</span>
                    </div>
                    <ul className="list-disc list-inside pl-4 text-sm text-muted-foreground max-h-40 overflow-y-auto">
                      {feeTierUpdateResults.failures.map((name, index) => (
                        <li key={index}>{name}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="flex justify-end pt-2">
                  <Button onClick={() => setFeeTierUpdateResults(null)}>Close</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Send invoice to alternate email dialog */}
          <Dialog open={!!altEmailInvoice} onOpenChange={(open) => { if (!open) { setAltEmailInvoice(null); setAltEmail(''); } }}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Send Invoice to Another Email</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Send this invoice to an alternate recipient. The organization's email on file will not be changed.
                </p>
                {altEmailInvoice?.organizationName && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">Organization: </span>
                    <span className="font-medium">{altEmailInvoice.organizationName}</span>
                  </div>
                )}
                {altEmailInvoice?.defaultEmail && (
                  <div className="text-sm">
                    <span className="text-muted-foreground">On file: </span>
                    <span>{altEmailInvoice.defaultEmail}</span>
                  </div>
                )}
                <div className="space-y-1">
                  <Label htmlFor="alt-email">Send to email address</Label>
                  <Input
                    id="alt-email"
                    type="email"
                    autoFocus
                    placeholder="name@example.com"
                    value={altEmail}
                    onChange={(e) => setAltEmail(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') submitSendToAltEmail(); }}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={() => { setAltEmailInvoice(null); setAltEmail(''); }}>
                    Cancel
                  </Button>
                  <Button onClick={submitSendToAltEmail} disabled={resendInvoice.isPending || !altEmail.trim()}>
                    <Mail className="h-4 w-4 mr-1" />
                    {resendInvoice.isPending ? 'Sending…' : 'Send Invoice'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </main>
      </div>
    </SidebarProvider>
  );
}