import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ErrorBoundary } from './components/ui/Primitives';
import { GrantStoreProvider } from './store/useGrantStore';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { DemoEntryPage } from './pages/DemoEntryPage';
import { DocsPage } from './pages/DocsPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { GovernancePage } from './pages/GovernancePage';
import { InboxPage } from './pages/InboxPage';
import { LandingPage } from './pages/LandingPage';
import { LibraryPage } from './pages/LibraryPage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProposalStudioPage } from './pages/ProposalStudioPage';

function WorkspaceRoute({ children }: { children: React.ReactNode }) {
  return (
    <ErrorBoundary>
      <AppLayout>{children}</AppLayout>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <GrantStoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<ErrorBoundary><LandingPage /></ErrorBoundary>} />
          <Route path="/demo-user" element={<ErrorBoundary><DemoEntryPage /></ErrorBoundary>} />
          <Route path="/features" element={<ErrorBoundary><FeaturesPage /></ErrorBoundary>} />
          <Route path="/docs" element={<ErrorBoundary><DocsPage /></ErrorBoundary>} />
          <Route path="/privacy" element={<ErrorBoundary><PrivacyPage /></ErrorBoundary>} />

          <Route path="/app" element={<WorkspaceRoute><DashboardPage /></WorkspaceRoute>} />
          <Route path="/app/inbox" element={<WorkspaceRoute><InboxPage /></WorkspaceRoute>} />
          <Route path="/app/opportunities/:id" element={<WorkspaceRoute><OpportunityDetailPage /></WorkspaceRoute>} />
          <Route path="/app/opportunities/:id/studio" element={<WorkspaceRoute><ProposalStudioPage /></WorkspaceRoute>} />
          <Route path="/app/library" element={<WorkspaceRoute><LibraryPage /></WorkspaceRoute>} />
          <Route path="/app/profile" element={<WorkspaceRoute><ProfilePage /></WorkspaceRoute>} />
          <Route path="/app/calendar" element={<WorkspaceRoute><CalendarPage /></WorkspaceRoute>} />
          <Route path="/app/analytics" element={<WorkspaceRoute><AnalyticsPage /></WorkspaceRoute>} />
          <Route path="/app/governance" element={<WorkspaceRoute><GovernancePage /></WorkspaceRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </GrantStoreProvider>
  );
}
