import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { NotificationsProvider } from './context/NotificationsContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { useAuth } from './context/AuthContext';

const Landing = lazy(() => import('./pages/Landing').then(m => ({ default: m.Landing })));
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Register').then(m => ({ default: m.Register })));
const Unauthorized = lazy(() => import('./pages/Unauthorized').then(m => ({ default: m.Unauthorized })));
const DashboardOverview = lazy(() => import('./pages/DashboardOverview').then(m => ({ default: m.DashboardOverview })));
const Rooms = lazy(() => import('./pages/Rooms').then(m => ({ default: m.Rooms })));
const Tenants = lazy(() => import('./pages/Tenants').then(m => ({ default: m.Tenants })));
const Invoices = lazy(() => import('./pages/Invoices').then(m => ({ default: m.Invoices })));
const Expenses = lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })));
const Complaints = lazy(() => import('./pages/Complaints').then(m => ({ default: m.Complaints })));
const Notices = lazy(() => import('./pages/Notices').then(m => ({ default: m.Notices })));
const Mess = lazy(() => import('./pages/Mess').then(m => ({ default: m.Mess })));
const Visitors = lazy(() => import('./pages/Visitors').then(m => ({ default: m.Visitors })));
const Reports = lazy(() => import('./pages/Reports').then(m => ({ default: m.Reports })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const StaffManagement = lazy(() => import('./pages/StaffManagement').then(m => ({ default: m.StaffManagement })));
const Profile = lazy(() => import('./pages/Profile').then(m => ({ default: m.Profile })));
const Notifications = lazy(() => import('./pages/Notifications').then(m => ({ default: m.Notifications })));
const MyTasks = lazy(() => import('./pages/MyTasks').then(m => ({ default: m.MyTasks })));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
  </div>
);

const HomeGate = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return user ? <Navigate to="/dashboard" replace /> : <Landing />;
};

export function App() {
  return (
    <MotionConfig reducedMotion="user">
    <ThemeProvider>
      <AuthProvider>
        <SettingsProvider>
          <NotificationsProvider>
            <ToastProvider>
              <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomeGate />} />
          <Route path="/home" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* Protected Routes */}
          <Route
            element={
              <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<DashboardOverview />} />
            
            {/* Module 3: Rooms */}
            <Route 
              path="rooms" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'staff']}>
                  <Rooms />
                </ProtectedRoute>
              } 
            />

            {/* Module 4: Tenants */}
            <Route 
              path="tenants" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'staff']}>
                  <Tenants />
                </ProtectedRoute>
              } 
            />

            {/* Module 5: Invoices */}
            <Route 
              path="invoices" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Invoices />
                </ProtectedRoute>
              } 
            />

            {/* Module 6: Expenses */}
            <Route 
              path="expenses" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Expenses />
                </ProtectedRoute>
              } 
            />

            {/* Module 7: Complaints */}
            <Route 
              path="complaints" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Complaints />
                </ProtectedRoute>
              } 
            />

            {/* Module 8: Notices */}
            <Route 
              path="notices" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Notices />
                </ProtectedRoute>
              } 
            />

            {/* Module 9: Mess */}
            <Route 
              path="mess" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Mess />
                </ProtectedRoute>
              } 
            />

            {/* Module 10: Visitors */}
            <Route 
              path="visitors" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'staff']}>
                  <Visitors />
                </ProtectedRoute>
              } 
            />

            {/* Module 11: Reports */}
            <Route 
              path="reports" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Reports />
                </ProtectedRoute>
              } 
            />

            {/* Settings & Info */}
            <Route 
              path="settings" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Settings />
                </ProtectedRoute>
              } 
            />

            {/* Staff Management */}
            <Route 
              path="staff-management" 
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <StaffManagement />
                </ProtectedRoute>
              } 
            />

            {/* Profile */}
            <Route 
              path="profile" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Profile />
                </ProtectedRoute>
              } 
            />

            {/* Notifications */}
            <Route 
              path="notifications" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'tenant', 'staff']}>
                  <Notifications />
                </ProtectedRoute>
              } 
            />

            {/* My Tasks */}
            <Route 
              path="my-tasks" 
              element={
                <ProtectedRoute allowedRoles={['admin', 'staff']}>
                  <MyTasks />
                </ProtectedRoute>
              } 
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
              </Suspense>
              </BrowserRouter>
            </ToastProvider>
          </NotificationsProvider>
        </SettingsProvider>
      </AuthProvider>
    </ThemeProvider>
    </MotionConfig>
  );
}

export default App;