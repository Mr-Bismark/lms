import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { ThemeProvider } from './context/ThemeContext'
import { ProtectedRoute } from './routes/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import RoleRedirect from './pages/auth/RoleRedirect'
import AdminDashboard from './pages/admin/Dashboard'
import Provision from './pages/admin/Provision'
import Users from './pages/admin/Users'
import Analytics from './pages/admin/Analytics'
import SettingsPage from './pages/admin/Settings'
import LibrarianDashboard from './pages/librarian/Dashboard'
import Desk from './pages/librarian/Desk'
import Inventory from './pages/librarian/Inventory'
import Archive from './pages/librarian/Archive'
import PatronDashboard from './pages/patron/Dashboard'
import Catalog from './pages/patron/Catalog'
import Loans from './pages/patron/Loans'
import Fines from './pages/patron/Fines'
import Profile from './pages/Profile'
import Guide from './pages/Guide'
import ActivityPage from './pages/Activity'
import { adminGuide, librarianGuide, patronGuide } from './pages/guideContent'
import { adminNav } from './pages/admin/nav'
import { librarianNav } from './pages/librarian/nav'
import { patronNav } from './pages/patron/nav'

export default function App() {
  return (
    <ToastProvider>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/redirect" element={<RoleRedirect />} />

            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allow={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/provision"
              element={
                <ProtectedRoute allow={['admin']}>
                  <Provision />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allow={['admin']}>
                  <Users />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <ProtectedRoute allow={['admin']}>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allow={['admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/profile"
              element={
                <ProtectedRoute allow={['admin']}>
                  <Profile nav={adminNav} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/guide"
              element={
                <ProtectedRoute allow={['admin']}>
                  <Guide nav={adminNav} title="Admin" sections={adminGuide} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/activity"
              element={
                <ProtectedRoute allow={['admin']}>
                  <ActivityPage nav={adminNav} title="Admin" scopeNote="Every system action, across all roles — including account and policy changes." />
                </ProtectedRoute>
              }
            />

            <Route
              path="/librarian/dashboard"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <LibrarianDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/desk"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <Desk />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/inventory"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <Inventory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/archive"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <Archive />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/profile"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <Profile nav={librarianNav} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/guide"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <Guide nav={librarianNav} title="Librarian" sections={librarianGuide} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/librarian/activity"
              element={
                <ProtectedRoute allow={['librarian']}>
                  <ActivityPage nav={librarianNav} title="Librarian" scopeNote="Day-to-day library operations — checkouts, returns, approvals, and catalog changes." />
                </ProtectedRoute>
              }
            />

            <Route
              path="/patron/dashboard"
              element={
                <ProtectedRoute allow={['patron']}>
                  <PatronDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patron/catalog"
              element={
                <ProtectedRoute allow={['patron']}>
                  <Catalog />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patron/loans"
              element={
                <ProtectedRoute allow={['patron']}>
                  <Loans />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patron/fines"
              element={
                <ProtectedRoute allow={['patron']}>
                  <Fines />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patron/profile"
              element={
                <ProtectedRoute allow={['patron']}>
                  <Profile nav={patronNav} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/patron/guide"
              element={
                <ProtectedRoute allow={['patron']}>
                  <Guide nav={patronNav} title="Patron" sections={patronGuide} />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ToastProvider>
  )
}
