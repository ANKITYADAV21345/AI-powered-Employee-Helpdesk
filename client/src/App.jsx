import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PortalLayout from './components/PortalLayout';
import LoginPage from './pages/LoginPage';

import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import AcePilotPage from './pages/employee/AcePilotPage';
import MyTicketsPage from './pages/employee/MyTicketsPage';
import WorkflowsPage from './pages/employee/WorkflowsPage';
import MyGrowthPage from './pages/employee/MyGrowthPage';
import PolicyLibraryPage from './pages/employee/PolicyLibraryPage';

import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import PeopleIntelligencePage from './pages/admin/PeopleIntelligencePage';
import KnowledgeStudioPage from './pages/admin/KnowledgeStudioPage';
import KnowledgeGapsPage from './pages/admin/KnowledgeGapsPage';
import TicketConsolePage from './pages/admin/TicketConsolePage';
import WorkflowApprovalsPage from './pages/admin/WorkflowApprovalsPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'hr_admin' ? '/admin/overview' : '/employee/dashboard'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Employee Portal */}
      <Route
        path="/employee"
        element={
          <ProtectedRoute allowedRoles={['employee', 'hr_admin']}>
            <PortalLayout portal="employee" />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<EmployeeDashboard />} />
        <Route path="copilot" element={<AcePilotPage />} />
        <Route path="tickets" element={<MyTicketsPage />} />
        <Route path="workflows" element={<WorkflowsPage />} />
        <Route path="growth" element={<MyGrowthPage />} />
        <Route path="policies" element={<PolicyLibraryPage />} />
      </Route>

      {/* Admin / HR Command Center */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['hr_admin']}>
            <PortalLayout portal="admin" />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<AdminOverviewPage />} />
        <Route path="analytics" element={<PeopleIntelligencePage />} />
        <Route path="knowledge" element={<KnowledgeStudioPage />} />
        <Route path="knowledge-gaps" element={<KnowledgeGapsPage />} />
        <Route path="tickets" element={<TicketConsolePage />} />
        <Route path="workflows" element={<WorkflowApprovalsPage />} />
        <Route path="audit" element={<AuditLogsPage />} />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
