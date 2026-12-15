import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ConfidentialityAgreementModal } from "@/components/ConfidentialityAgreementModal";
import { AdminHelpAssistant } from "@/components/AdminHelpAssistant";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import PasswordReset from "./pages/PasswordReset";
import MasterDashboard from "./pages/MasterDashboard";
import Members from "./pages/Members";
import MembershipFees from "./pages/MembershipFees";
import Invoices from "./pages/Invoices";
import PublicDirectory from "./pages/PublicDirectory";
import PublicMap from "./pages/PublicMap";
import MemberMap from "./pages/MemberMap";
import RegistrationConfirmation from "./pages/RegistrationConfirmation";
import Settings from "./pages/Settings";
import Profile from "./pages/Profile";
import ProfileEdit from "./pages/ProfileEdit";

import Dashboards from "./pages/Dashboards";
import ResearchDashboard from "./pages/ResearchDashboard";
import MemberAnalytics from "./pages/MemberAnalytics";
import MemberSecurity from "./pages/MemberSecurity";
import AdminMemberSecurity from "./pages/AdminMemberSecurity";
import UserMessages from "./pages/UserMessages";
import BoardOfDirectors from "./pages/BoardOfDirectors";
import Surveys from "./pages/Surveys";
import AdminSurveys from "./pages/AdminSurveys";
import ExternalApplications from "./pages/ExternalApplications";
import InboundPayments from "./pages/InboundPayments";
import PaymentSuccess from "./pages/PaymentSuccess";
import BusinessPartners from "./pages/BusinessPartners";
import BusinessPartnerDetail from "./pages/BusinessPartnerDetail";
import AdminBusinessPartners from "./pages/AdminBusinessPartners";
import { PartnersEmbedDirectory, PartnersEmbedDetail } from "./pages/PartnersEmbed";
import PublicPartnerApplication from "./pages/PublicPartnerApplication";
import MeetingPolls from "./pages/MeetingPolls";
import MeetingPollDetail from "./pages/MeetingPollDetail";
import PublicMeetingPoll from "./pages/PublicMeetingPoll";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Make queryClient globally accessible for normalization utilities
if (typeof window !== 'undefined') {
  (window as any).queryClient = queryClient;
}

// Dynamically determine basename when the app is hosted under a subpath (e.g., /new/join-the-hess-consortium)
const baseName = (() => {
  try {
    const path = window.location.pathname || '';
    // Known external mount path for public registration
    const knownBase = '/new/join-the-hess-consortium';
    return path.startsWith(knownBase) ? knownBase : '/';
  } catch {
    return '/';
  }
})();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter basename={baseName}>
          <ConfidentialityAgreementModal />
          <AdminHelpAssistant />
          <Routes>
            <Route path="/" element={<ProtectedRoute><Index /></ProtectedRoute>} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/password-reset" element={<PasswordReset />} />
            <Route path="/dashboard" element={<ProtectedRoute><MasterDashboard /></ProtectedRoute>} />
            <Route path="/members" element={<ProtectedRoute><Members /></ProtectedRoute>} />
            <Route path="/user-messages" element={<ProtectedRoute><UserMessages /></ProtectedRoute>} />
            <Route path="/dashboards" element={<ProtectedRoute><Dashboards /></ProtectedRoute>} />
            <Route path="/research-dashboard" element={<ProtectedRoute><ResearchDashboard /></ProtectedRoute>} />
            <Route path="/member-analytics" element={<ProtectedRoute><MemberAnalytics /></ProtectedRoute>} />
            <Route path="/admin-security" element={<ProtectedRoute><AdminMemberSecurity /></ProtectedRoute>} />
            <Route path="/member-security" element={<ProtectedRoute><MemberSecurity /></ProtectedRoute>} />
            <Route path="/membership-fees" element={<ProtectedRoute><MembershipFees /></ProtectedRoute>} />
            <Route path="/invoices" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
            <Route path="/public/directory" element={<PublicDirectory />} />
            <Route path="/public/map" element={<PublicMap />} />
            <Route path="/public-map" element={<ProtectedRoute><MemberMap /></ProtectedRoute>} />
            <Route path="/registration-confirmation" element={<RegistrationConfirmation />} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/profile/:profileId" element={<ProtectedRoute><ProfileEdit /></ProtectedRoute>} />
            <Route path="/board-of-directors" element={<ProtectedRoute><BoardOfDirectors /></ProtectedRoute>} />
            <Route path="/cohort-information" element={<Navigate to="/board-of-directors?tab=cohorts" replace />} />
            <Route path="/surveys" element={<ProtectedRoute><Surveys /></ProtectedRoute>} />
            <Route path="/admin/surveys" element={<ProtectedRoute><AdminSurveys /></ProtectedRoute>} />
            <Route path="/admin/external-apps" element={<ProtectedRoute><ExternalApplications /></ProtectedRoute>} />
            <Route path="/admin/inbound-payments" element={<ProtectedRoute><InboundPayments /></ProtectedRoute>} />
            <Route path="/payment/success" element={<ProtectedRoute><PaymentSuccess /></ProtectedRoute>} />
            <Route path="/partners" element={<BusinessPartners />} />
            <Route path="/partners/:slug" element={<BusinessPartnerDetail />} />
            <Route path="/public/partner-application" element={<PublicPartnerApplication />} />
            <Route path="/public/partners" element={<PartnersEmbedDirectory />} />
            <Route path="/public/partners/:slug" element={<PartnersEmbedDetail />} />
            <Route path="/embed/partners" element={<PartnersEmbedDirectory />} />
            <Route path="/embed/partners/:slug" element={<PartnersEmbedDetail />} />
            <Route path="/admin/partners" element={<ProtectedRoute><AdminBusinessPartners /></ProtectedRoute>} />
            <Route path="/meeting-polls" element={<ProtectedRoute><MeetingPolls /></ProtectedRoute>} />
            <Route path="/meeting-polls/:pollId" element={<ProtectedRoute><MeetingPollDetail /></ProtectedRoute>} />
            <Route path="/public/poll/:token" element={<PublicMeetingPoll />} />

            
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
