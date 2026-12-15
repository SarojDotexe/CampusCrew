import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PlatformProvider } from './context/PlatformContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { Loader } from './components/common';
import LandingPage from './pages/public/LandingPage';
import { USER_ROLES } from './utils/constants';

// Route-level code splitting keeps the initial mobile bundle lightweight
const DesignSystemPreview = lazy(() => import('./pages/public/DesignSystemPreview'));
const ExploreTasksPage = lazy(() => import('./pages/public/ExploreTasksPage'));
const TaskDetailsPage = lazy(() => import('./pages/public/TaskDetailsPage'));
const FreelancerProfilePage = lazy(() => import('./pages/public/FreelancerProfilePage'));
const UserProfilePage = lazy(() => import('./pages/public/UserProfilePage'));

const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));

const ClientDashboardPage = lazy(() => import('./pages/client/ClientDashboardPage'));
const ClientTasksPage = lazy(() => import('./pages/client/ClientTasksPage'));
const ClientProposalsPage = lazy(() => import('./pages/client/ClientProposalsPage'));
const PostTaskPage = lazy(() => import('./pages/client/PostTaskPage'));

const FreelancerDashboardPage = lazy(() => import('./pages/freelancer/FreelancerDashboardPage'));
const FreelancerExplorePage = lazy(() => import('./pages/freelancer/FreelancerExplorePage'));
const FreelancerProposalsPage = lazy(() => import('./pages/freelancer/FreelancerProposalsPage'));
const FreelancerProjectsPage = lazy(() => import('./pages/freelancer/FreelancerProjectsPage'));

const AccountProfilePage = lazy(() => import('./pages/shared/AccountProfilePage'));
const AccountSettingsPage = lazy(() => import('./pages/shared/AccountSettingsPage'));
const MessagesPage = lazy(() => import('./pages/shared/MessagesPage'));

const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminTasksPage = lazy(() => import('./pages/admin/AdminTasksPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));
const AdminReportsPage = lazy(() => import('./pages/admin/AdminReportsPage'));
const AdminAnnouncementsPage = lazy(() => import('./pages/admin/AdminAnnouncementsPage'));
const AdminAuditLogsPage = lazy(() => import('./pages/admin/AdminAuditLogsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RealtimeProvider>
        <PlatformProvider>
        <BrowserRouter>
          <Suspense fallback={<Loader fullScreen label="Loading page..." />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/design-system" element={<DesignSystemPreview />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/explore" element={<ExploreTasksPage />} />
            <Route path="/tasks/:id" element={<TaskDetailsPage />} />
            <Route path="/freelancers/:id" element={<FreelancerProfilePage />} />
            <Route path="/clients/:id" element={<UserProfilePage />} />
            <Route path="/users/:id" element={<UserProfilePage />} />

            {/* Client Protected Routes */}
            <Route
              path="/client/dashboard"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <ClientDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/tasks"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <ClientTasksPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/tasks/create"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <PostTaskPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/tasks/:id"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <TaskDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/proposals"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <ClientProposalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/messages"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <MessagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/profile"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <AccountProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/settings"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.CLIENT]}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Freelancer Protected Routes */}
            <Route
              path="/freelancer/dashboard"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <FreelancerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/explore"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <FreelancerExplorePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/proposals"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <FreelancerProposalsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/projects"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <FreelancerProjectsPage defaultTab="active" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/completed"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <FreelancerProjectsPage defaultTab="completed" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/messages"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <MessagesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/profile"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <AccountProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/freelancer/settings"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.FREELANCER]}>
                  <AccountSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Protected Routes (no public admin registration; provisioned backend-only) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <Navigate to="/admin/dashboard" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/tasks"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminTasksPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reviews"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminReviewsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/announcements"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminAnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </BrowserRouter>
        </PlatformProvider>
        </RealtimeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
